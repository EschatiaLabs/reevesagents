// Agent I/O commands: peek, kill, send, key, interrupt, delete, agents.

import type { Command } from 'commander'
import { sweepAttentionThrottled } from '../../core/attention.js'
import { loadConfig } from '../../core/config.js'
import { compactText } from '../../core/compact-text.js'
import {
  peekAgent, killAgent, sendText, sendKey, interrupt, waitForAgentIdle, waitForRunIdle, WAIT_DEFAULT_TIMEOUT_SECONDS,
  type AllowedKey, ALLOWED_KEYS, type WaitState, type WaitResult,
} from '../../core/runtime.js'
import { listAgents, deleteAgent } from '../../core/runs.js'
import { normalizeProvider } from '../../core/providers.js'
import type { AttentionReason, Provider, TaskStatus } from '../../core/types.js'
import { providerDisplayName } from '../../utils/display.js'
import { parseIntegerOption, resolveAgent, resolveRun, requireDestructiveConfirmation } from './helpers.js'

export function registerPeek(program: Command): void {
  program
    .command('peek <agent-id>')
    .description('show recent output from one agent')
    .option('-n, --lines <n>', 'number of lines (defaults to the peek_lines setting)')
    .option('--json', 'output JSON with lines array')
    .option('--compact', 'drop border-only lines and collapse repeated blank lines')
    .action((id, opts) => {
      const lines = opts.lines === undefined
        ? loadConfig().global.peek_lines
        : parseIntegerOption(opts.lines, '--lines', 1)
      try {
        const agent = resolveAgent(id)
        const text = peekAgent(agent.id, lines)
        // Checked before compacting: a pane of only borders compacts to '' but was read fine.
        if (!text) {
          throw new Error(`no output for agent ${agent.id}`)
        }
        const output = opts.compact ? compactText(text) : text
        if (opts.json) {
          console.log(JSON.stringify({ agent_id: agent.id, lines: output ? output.split('\n') : [] }, null, 2))
          return
        }
        console.log(output)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

// The exit codes are the command's contract: a script asks "is it done" and gets an answer without parsing text.
export const WAIT_EXIT_CODE: Record<WaitState, number> = { idle: 0, timeout: 1, no_detector: 2, gone: 3 }

export function registerWait(program: Command): void {
  program
    .command('wait [agent-id]')
    .description('block until one agent or every agent in a run is idle, then show its recent output')
    .option('--run <id>', 'block until every live agent in this run is idle (use instead of an agent id)')
    .option('-t, --timeout <seconds>', 'give up after this many seconds', String(WAIT_DEFAULT_TIMEOUT_SECONDS))
    .option('-n, --lines <n>', 'number of lines to show (defaults to the peek_lines setting)')
    .option('--json', 'output JSON with agent_id, state and lines array (one object, or an array with --run)')
    .action((id: string | undefined, opts: { run?: string, timeout?: string, lines?: string, json?: boolean }) => {
      const timeoutSeconds = parseIntegerOption(opts.timeout, '--timeout', 0)
      const lines = opts.lines === undefined
        ? loadConfig().global.peek_lines
        : parseIntegerOption(opts.lines, '--lines', 1)

      // Exactly one target: an agent id or a run. A script that passes both (or neither) gets a
      // usage error before any wait starts, so a typo can never turn into a ten-minute block.
      if (id && opts.run) {
        console.error('pass either an agent id or --run, not both')
        process.exit(1)
      }
      if (!id && !opts.run) {
        console.error('pass an agent id or --run <id>')
        process.exit(1)
      }

      if (opts.run) {
        try {
          const runId = resolveRun(opts.run).id
          const result = waitForRunIdle(runId, { timeoutSeconds, lines })
          if (opts.json) {
            console.log(JSON.stringify(result.entries.map(entry => ({
              agent_id: entry.agent_id,
              state: entry.state,
              lines: entry.output ? entry.output.split('\n') : [],
            })), null, 2))
          } else {
            for (const entry of result.entries) {
              if (entry.state === 'idle') console.log(`agent ${entry.agent_id.slice(0, 8)} idle`)
              else console.error(entry.reason ?? `agent ${entry.agent_id.slice(0, 8)} ${entry.state}`)
            }
          }
          // One exit code for the whole run: the worst state across agents, so a script can tell
          // the difference between slow, unobservable and gone the same way it does for one agent.
          process.exit(WAIT_EXIT_CODE[result.state])
        } catch (err) {
          console.error(err instanceof Error ? err.message : String(err))
          process.exit(1)
        }
        return
      }

      // An id that names no agent is the "gone" case, not a crash: the caller still gets the exit code and, under
      // --json, the same object it would get for a pane that disappeared mid-wait. An ambiguous id is a usage error.
      let agentId = id as string
      let missing: string | null = null
      try {
        agentId = resolveAgent(agentId).id
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        if (!message.startsWith('agent not found')) {
          console.error(message)
          process.exit(1)
        }
        missing = message
      }

      const result: WaitResult = missing
        ? { state: 'gone', reason: missing, output: '' }
        : waitForAgentIdle(agentId, { timeoutSeconds, lines })
      if (opts.json) {
        // Non-idle results carry the same explanation that text mode writes to stderr, so a script reading the
        // JSON can report why the wait failed (issue #592). Idle output keeps its shape.
        const failure = result.state === 'idle'
          ? {}
          : { reason: result.reason ?? `timed out after ${timeoutSeconds}s waiting for ${agentId} to go idle` }
        console.log(JSON.stringify({
          agent_id: agentId,
          state: result.state,
          lines: result.output ? result.output.split('\n') : [],
          ...failure,
        }, null, 2))
      } else if (result.state === 'idle' && result.output) {
        console.log(result.output)
      }
      if (result.state === 'idle') return
      console.error(result.reason ?? `timed out after ${timeoutSeconds}s waiting for ${agentId} to go idle`)
      process.exit(WAIT_EXIT_CODE[result.state])
    })
}

export function registerKill(program: Command): void {
  program
    .command('kill <agent-id>')
    .description('stop one agent')
    .option('-y, --yes', 'confirm stop')
    .option('--json', 'output JSON')
    .action((id, opts) => {
      try {
        requireDestructiveConfirmation(opts, 'stop agent')
        const agent = resolveAgent(id)
        const killed = killAgent(agent.id)
        if (opts.json) {
          console.log(JSON.stringify(killed, null, 2))
          return
        }
        console.log(`stopped ${killed.id.slice(0, 8)}  ${killed.nickname}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerSend(program: Command): void {
  program
    .command('send <agent-id> <text...>')
    .description('paste text into an agent')
    .option('--json', 'output JSON with agent_id and nickname')
    .action((id, textParts: string[], opts: { json?: boolean }) => {
      try {
        const agent = resolveAgent(id)
        sendText(agent.id, textParts.join(' '))
        if (opts.json) {
          console.log(JSON.stringify({ agent_id: agent.id, nickname: agent.nickname }, null, 2))
          return
        }
        console.log(`sent to ${agent.id.slice(0, 8)}  ${agent.nickname}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerKey(program: Command): void {
  program
    .command('key <agent-id> <key>')
    .description(`send a single keypress to an agent (${ALLOWED_KEYS.join(', ')})`)
    .option('--json', 'output JSON with agent_id, nickname and key')
    .action((id, key: string, opts: { json?: boolean }) => {
      try {
        const agent = resolveAgent(id)
        if (!ALLOWED_KEYS.includes(key as AllowedKey)) {
          throw new Error(`unsupported key: ${key} (allowed: ${ALLOWED_KEYS.join(', ')})`)
        }
        sendKey(agent.id, key as AllowedKey)
        if (opts.json) {
          console.log(JSON.stringify({ agent_id: agent.id, nickname: agent.nickname, key }, null, 2))
          return
        }
        console.log(`sent ${key} to ${agent.id.slice(0, 8)}  ${agent.nickname}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerInterrupt(program: Command): void {
  program
    .command('interrupt <agent-id>')
    .description('send an interrupt (ctrl-c) to an agent')
    .option('--json', 'output JSON with agent_id and nickname')
    .action((id, opts: { json?: boolean }) => {
      try {
        const agent = resolveAgent(id)
        interrupt(agent.id)
        if (opts.json) {
          console.log(JSON.stringify({ agent_id: agent.id, nickname: agent.nickname }, null, 2))
          return
        }
        console.log(`interrupted ${agent.id.slice(0, 8)}  ${agent.nickname}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerDelete(program: Command): void {
  program
    .command('delete <agent-id>')
    .description('delete an ended agent')
    .option('-y, --yes', 'confirm delete')
    .option('--json', 'output JSON')
    .action((id, opts) => {
      try {
        requireDestructiveConfirmation(opts, 'delete agent')
        const agent = resolveAgent(id)
        const deleted = deleteAgent(agent.id)
        if (opts.json) {
          console.log(JSON.stringify(deleted, null, 2))
          return
        }
        console.log(`deleted ${deleted.id.slice(0, 8)}  ${deleted.nickname}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

const TASK_STATUSES: readonly TaskStatus[] = ['queued', 'working', 'done', 'failed', 'blocked']

const ATTENTION_LABELS: Record<AttentionReason, string> = {
  approval: 'needs approval',
  input: 'needs answer',
  question: 'has question',
}

function parseTaskStatus(value: string): TaskStatus {
  const status = value.trim().toLowerCase()
  if (!TASK_STATUSES.includes(status as TaskStatus)) {
    throw new Error(`unknown status: ${value} (allowed: ${TASK_STATUSES.join(', ')})`)
  }
  return status as TaskStatus
}

function parseProviderOption(value: string): Provider {
  const provider = normalizeProvider(value)
  if (!provider) {
    throw new Error(`unknown provider: ${value}. Run "reevesagents providers" for ids and aliases.`)
  }
  return provider
}

export function registerAgents(program: Command): void {
  program
    .command('agents [run-id]')
    .description('list agents, optionally only those in one run')
    .option('--status <status>', `only agents with this task status (${TASK_STATUSES.join(', ')})`)
    .option('--provider <provider>', 'only agents of this provider (id or alias)')
    .option('--json', 'output JSON array')
    .action((runId: string | undefined, opts: { status?: string, provider?: string, json?: boolean }) => {
      try {
        const status = opts.status === undefined ? undefined : parseTaskStatus(opts.status)
        const provider = opts.provider === undefined ? undefined : parseProviderOption(opts.provider)
        const run = runId === undefined ? undefined : resolveRun(runId)
        // A shell-only setup has no TUI tick or Web UI server, so without this call the stored
        // attention would never be detected or cleared. MCP `list` does the same.
        sweepAttentionThrottled()
        const agents = listAgents(run?.id)
          .filter(agent => (status === undefined || agent.task_status === status)
            && (provider === undefined || agent.provider === provider))
        if (opts.json) {
          console.log(JSON.stringify(agents, null, 2))
          return
        }
        if (agents.length === 0) {
          console.log('no agents')
          return
        }
        for (const agent of agents) {
          const note = agent.task_note.trim()
          const effort = agent.effort && agent.effort !== 'default' ? `  effort ${agent.effort}` : ''
          const authMode = agent.auth_mode === 'api-key' ? '  api-key' : ''
          const attention = agent.attention ? `  ${ATTENTION_LABELS[agent.attention.reason]}` : ''
          console.log(`${agent.id.slice(0, 8)}  ${agent.run_id.slice(0, 8)}  ${agent.role.padEnd(6)}  ${agent.task_status.padEnd(7)}  ${providerDisplayName(agent.provider).padEnd(14)}  ${(agent.model || 'default').padEnd(16)}  ${agent.nickname}${effort}${authMode}${attention}${note ? `  ${note}` : ''}`)
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}
