import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { AgentRecord, RunRecord } from '../src/core/types.js'

// CLI feature-parity coverage: every command added for parity with the TUI and
// web UI is driven through the real commander program with a temp registry. The
// tmux side effects are intercepted through a single execFileSync mock, so no
// real tmux session is ever touched.

const execFileSync = vi.hoisted(() => vi.fn())
vi.mock('node:child_process', () => ({ execFileSync, spawnSync: vi.fn(() => ({ status: 1, stdout: '' })) }))

let tmpDir: string
let savedTmux: string | undefined

beforeEach(() => {
  vi.stubEnv('ALLOW_DESTRUCTIVE', '')
  tmpDir = mkdtempSync(join(tmpdir(), 'reeves-cli-parity-'))
  process.env.REEVES_REGISTRY = tmpDir
  process.env.REEVES_CONFIG = join(tmpDir, 'config.json')
  savedTmux = process.env.TMUX
  delete process.env.TMUX
  execFileSync.mockReset()
})

afterEach(() => {
  vi.unstubAllEnvs()
  delete process.env.REEVES_REGISTRY
  delete process.env.REEVES_CONFIG
  if (savedTmux === undefined) delete process.env.TMUX
  else process.env.TMUX = savedTmux
  rmSync(tmpDir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

// Fresh commander program per call so option state from one command never leaks
// into the next. exitOverride turns commander's own exits into throws; we also
// stub process.exit so action-level error exits surface as throws too.
async function loadCli() {
  vi.resetModules()
  const { program } = await import('../src/surfaces/cli/index.js')
  program.exitOverride()
  return program
}

interface RunArgs {
  out: string
  err: string
}

async function runCli(args: string[]): Promise<RunArgs> {
  const program = await loadCli()
  const out: string[] = []
  const err: string[] = []
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => { out.push(parts.join(' ')) })
  const errSpy = vi.spyOn(console, 'error').mockImplementation((...parts) => { err.push(parts.join(' ')) })
  const exitSpy = vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Error(`process.exit(${code ?? 0})`)
  }) as never)
  try {
    await program.parseAsync(args, { from: 'user' })
    return { out: out.join('\n'), err: err.join('\n') }
  } catch (error) {
    // Keep what the command printed before it exited: option-parsing rejections are
    // asserted on the error text as well as the exit code.
    if (error instanceof Error) Object.assign(error, { cliOut: out.join('\n'), cliErr: err.join('\n') })
    throw error
  } finally {
    logSpy.mockRestore()
    errSpy.mockRestore()
    exitSpy.mockRestore()
  }
}

describe('expected command errors', () => {
  it.each([
    { args: ['peek', 'nope'], message: 'agent not found: nope' },
    { args: ['open', 'nope'], message: 'agent not found: nope' },
    { args: ['stop', 'nope'], message: 'refusing to stop run without --yes or ALLOW_DESTRUCTIVE=1' },
    { args: ['kill', 'nope'], message: 'refusing to stop agent without --yes or ALLOW_DESTRUCTIVE=1' },
    { args: ['delete', 'nope'], message: 'refusing to delete agent without --yes or ALLOW_DESTRUCTIVE=1' },
    { args: ['delete-run', 'nope'], message: 'refusing to delete run without --yes or ALLOW_DESTRUCTIVE=1' },
    { args: ['delete-history', 'nope'], message: 'refusing to delete history record without --yes or ALLOW_DESTRUCTIVE=1' },
    { args: ['delete-preset', 'nope'], message: 'refusing to delete preset without --yes or ALLOW_DESTRUCTIVE=1' },
  ])('prints the plain message and exits 1 for $args', async ({ args, message }) => {
    await expect(runCli(args)).rejects.toMatchObject({
      message: 'process.exit(1)',
      cliErr: message,
      cliOut: '',
    })
  })
})

// Command name from a mocked exec call: 'tmux X' on POSIX, 'node <winmux> X' on win32.
function tmuxCmdName(call: unknown[]): string | undefined {
  const [file, args] = call as [string, string[]]
  if (file === 'tmux') return args?.[0]
  if (file === process.execPath && args?.[0]?.includes('winmux')) return args?.[1]
  return undefined
}

// Command args from a mocked exec call with the winmux prefix stripped.
function tmuxCallArgs(call: unknown[]): string[] {
  const [, args] = call as [string, string[]]
  if ((call as [string])[0] === process.execPath && args?.[0]?.includes('winmux')) return args.slice(1)
  return args ?? []
}

function makeRun(id: string, overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    id,
    name: `run-${id}`,
    status: 'running',
    tmux_session: `reeves-${id}`,
    reeves_window_id: '@0',
    reeves_pane_id: '%0',
    root_agent_id: `${id}-root`,
    working_dir: '/tmp',
    preset_name: null,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
    ...overrides,
  }
}

function makeAgent(id: string, runId: string, overrides: Partial<AgentRecord> = {}): AgentRecord {
  return {
    id,
    run_id: runId,
    nickname: `agent-${id}`,
    provider: 'cc',
    model: '',
    role: 'worker',
    working_dir: '/tmp',
    task: 'do work',
    task_status: 'working',
    task_note: '',
    tmux_session: `reeves-${runId}`,
    tmux_window_id: '@1',
    tmux_pane_id: '%1',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: Date.now(),
    started_at: '2026-01-01T00:00:01.000Z',
    ended_at: null,
    ...overrides,
  }
}

// tmux fake for the runtime real driver: every command the runtime issues goes
// through execFileSync('tmux', ...). new-window hands back stable ids; the rest
// returns empty output, which is all the spawn/send/key paths need.
function wireTmux(): void {
  let next = 1
  // Membership probes list these; seeded records use @1/%1, the anchor is @0/%0.
  const windows = new Set(['@0', '@1'])
  const panes = new Set(['%0', '%1'])
  execFileSync.mockImplementation((file: string, args: string[]) => {
      if (file === process.execPath && String(args?.[0] ?? '').includes('winmux')) { file = 'tmux'; args = args!.slice(1) }
  if (file !== 'tmux') return Buffer.from('')
    if (args[0] === 'display-message') return '@0 %0'
    if (args[0] === 'new-window') {
      const id = next++
      windows.add(`@${id}`)
      panes.add(`%${id}`)
      return `@${id} %${id}`
    }
    if (args[0] === 'list-windows') return [...windows].join('\n')
    if (args[0] === 'list-panes') return [...panes].join('\n')
    if (args[0] === 'capture-pane') return 'ready'
    return ''
  })
}

// Same as wireTmux, but makes `which <bin>` throw for the listed binaries so the
// spawn preflight sees them as not installed.
function wireTmuxWithMissing(missingBins: string[]): void {
  let next = 1
  const windows = new Set(['@0', '@1'])
  const panes = new Set(['%0', '%1'])
  execFileSync.mockImplementation((file: string, args: string[]) => {
    if ((file === 'which' || file === 'where')) {
      if (missingBins.includes(args[0] as string)) throw new Error(`which: no ${args[0]}`)
      return Buffer.from('')
    }
      if (file === process.execPath && String(args?.[0] ?? '').includes('winmux')) { file = 'tmux'; args = args!.slice(1) }
  if (file !== 'tmux') return Buffer.from('')
    if (args[0] === 'display-message') return '@0 %0'
    if (args[0] === 'new-window') {
      const id = next++
      windows.add(`@${id}`)
      panes.add(`%${id}`)
      return `@${id} %${id}`
    }
    if (args[0] === 'list-windows') return [...windows].join('\n')
    if (args[0] === 'list-panes') return [...panes].join('\n')
    if (args[0] === 'capture-pane') return 'ready'
    return ''
  })
}

describe('cli parity', () => {
  it.each([
    ['add', false], ['add', true], ['spawn', false], ['spawn', true],
  ] as const)('rolls back a failed %s batch (json=%s) without partial output', async (command, json) => {
    wireTmux()
    const original = execFileSync.getMockImplementation()!
    const windows = new Set(['@0', '@1'])
    let launches = 0
    execFileSync.mockImplementation((file: string, args: string[]) => {
      const normalized = tmuxCallArgs([file, args])
      const cmd = tmuxCmdName([file, args])
      if (cmd === 'new-window') {
        if (++launches === 2) throw new Error('second launch failed')
        windows.add('@2')
        return '@2 %2'
      }
      if (cmd === 'list-windows') return [...windows].join('\n')
      if (cmd === 'kill-window') {
        windows.delete(normalized[normalized.indexOf('-t') + 1]!)
        return ''
      }
      return original(file, args)
    })
    const { writeRun, writeAgent, listAgents, readRun } = await import('../src/core/runs.js')
    writeRun(makeRun('rr', { working_dir: tmpDir }))
    writeAgent(makeAgent('rr-root', 'rr', { role: 'root', working_dir: tmpDir }))
    const beforeRun = readRun('rr')
    const beforeAgents = listAgents('rr')
    await expect(runCli([command, 'cc:first', 'cc:second', '--run', 'rr', ...(json ? ['--json'] : [])])).rejects.toMatchObject({
      message: 'process.exit(1)', cliErr: 'second launch failed', cliOut: '',
    })
    expect(windows).toEqual(new Set(['@0', '@1']))
    expect(readRun('rr')).toEqual(beforeRun)
    expect(listAgents('rr')).toEqual(beforeAgents)
  })

  describe('spawn options', () => {
    it('describes the provider checks in spawn help', async () => {
      const program = await loadCli()
      const spawn = program.commands.find(command => command.name() === 'spawn')!
      let help = ''
      spawn.configureOutput({ writeOut: text => { help += text } })
      spawn.outputHelp()
      expect(help).toContain('installed and CLI-compatible')
      expect(help).not.toMatch(/installed and logged in/i)
    })

    it('spawns into an existing run with --run and applies --skip permissions', async () => {
      wireTmux()
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('rr'))
      writeAgent(makeAgent('rr-root', 'rr', { role: 'root', id: 'rr-root' }))

      const { out } = await runCli(['spawn', 'cc:helper', '--run', 'rr', '--skip', '--prompt', 'hi'])
      expect(out).toMatch(/added 1 agents to/)

      const agents = listAgents('rr')
      const worker = agents.find(agent => agent.role === 'worker')!
      expect(worker.permissions).toBe('skip')
      expect(agents.find(agent => agent.role === 'root')!.id).toBe('rr-root')
    })

    it('starts a new run and sets skip permissions on root and workers with --skip', async () => {
      wireTmux()
      const { listAgents, listRuns } = await import('../src/core/runs.js')

      const { out } = await runCli(['spawn', 'cc:lead', 'codex:worker', '--skip', '--name', 'team'])
      expect(out).toMatch(/started/)
      // watch/steer hints are always shown; the permission-prompt hint is suppressed when skipping.
      expect(out).toContain('watch & steer')
      expect(out).not.toContain('re-run with --skip')

      const run = listRuns()[0]!
      expect(run.name).toBe('team')
      const perms = listAgents(run.id).map(agent => agent.permissions)
      expect(perms).toEqual(['skip', 'skip'])
    })

    it('shows the permission-prompt hint when --skip is not set', async () => {
      wireTmux()
      const { out } = await runCli(['spawn', 'cc:lead', '--name', 'team'])
      expect(out).toContain('re-run with --skip')
      expect(out).toContain('watch & steer')
    })

    it('prints JSON with the run id and agent ids under --json', async () => {
      wireTmux()
      const { out } = await runCli(['spawn', 'cc:lead', 'codex:worker', '--json', '--name', 'team'])
      const parsed = JSON.parse(out)
      expect(parsed.run.id).toBeTruthy()
      expect(parsed.agents).toHaveLength(2)
      expect(parsed.agents[0].role).toBe('root')
      expect(parsed.agents.every((agent: { id: string }) => typeof agent.id === 'string' && agent.id.length > 0)).toBe(true)
    })

    it('keeps colons in the model part of an agent spec', async () => {
      wireTmux()
      const { listAgents, listRuns } = await import('../src/core/runs.js')

      await runCli(['spawn', 'hermes:review:anthropic:claude-opus-4-8', 'cc:lead:opus', 'codex:worker'])

      const agents = listAgents(listRuns()[0]!.id)
      const modelOf = (nickname: string) => agents.find(agent => agent.nickname === nickname)!.model
      expect(agents.find(agent => agent.nickname === 'review')!.provider).toBe('hermes')
      expect(modelOf('review')).toBe('anthropic:claude-opus-4-8')
      expect(modelOf('lead')).toBe('opus')
      expect(modelOf('worker')).toBe('')
    })

    it('refuses to spawn and does not start a run when a provider CLI is missing', async () => {
      wireTmuxWithMissing(['deepseek'])
      const { listRuns } = await import('../src/core/runs.js')
      await expect(runCli(['spawn', 'cc:lead', 'deepseek:x'])).rejects.toThrow()
      expect(listRuns()).toHaveLength(0)
    })

    it('starts the only installed provider when no agent is named, without trying codex', async () => {
      const { PROVIDER_DEFS } = await import('../src/core/provider-registry.js')
      wireTmuxWithMissing(PROVIDER_DEFS.filter(def => def.id !== 'kimi').map(def => def.bin))
      const { listAgents, listRuns } = await import('../src/core/runs.js')

      await runCli(['spawn', '--name', 'solo'])

      expect(listAgents(listRuns()[0]!.id).map(agent => agent.provider)).toEqual(['kimi'])
      const launches = execFileSync.mock.calls.filter(call => tmuxCmdName(call) === 'new-window')
      expect(launches).toHaveLength(1)
      expect(JSON.stringify(launches)).toContain('kimi')
      expect(JSON.stringify(launches)).not.toContain('codex')
    })

    it('fails without starting a run when no agent is named and no provider is installed', async () => {
      const { PROVIDER_DEFS } = await import('../src/core/provider-registry.js')
      wireTmuxWithMissing(PROVIDER_DEFS.map(def => def.bin))
      const { listRuns } = await import('../src/core/runs.js')
      await expect(runCli(['spawn'])).rejects.toMatchObject({
        message: 'process.exit(1)', cliErr: expect.stringContaining('provider CLI not installed'),
      })
      expect(listRuns()).toHaveLength(0)
    })

    it('spawns amp and auggie with their documented model and effort flags', async () => {
      wireTmux()
      await runCli(['spawn', 'amp:lead:anthropic/claude-opus-5-5', 'auggie:w:sonnet4.6', '--effort', 'high', '--json'])
      const launches = execFileSync.mock.calls
        .filter(call => tmuxCmdName(call) === 'new-window')
        .map(call => tmuxCallArgs(call).flatMap(arg => Array.isArray(arg) ? arg : [String(arg)]).join(' '))
      expect(launches.some(line => line.includes('amp') && /'?--model'?\s+'?anthropic\/claude-opus-5-5'?/.test(line) && /'?--effort'?\s+'?high'?/.test(line))).toBe(true)
      expect(launches.some(line => line.includes('auggie') && /'?--thinking'?\s+'?high'?/.test(line) && /'?--model'?\s+'?sonnet4\.6'?/.test(line))).toBe(true)
    })
  })

  describe('add command', () => {
    it('adds an agent to the most recent active run without a run id', async () => {
      wireTmux()
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('old', { started_at: '2026-01-01T00:00:00.000Z' }))
      writeAgent(makeAgent('old-root', 'old', { role: 'root', id: 'old-root' }))
      writeRun(makeRun('new', { started_at: '2026-02-01T00:00:00.000Z' }))
      writeAgent(makeAgent('new-root', 'new', { role: 'root', id: 'new-root' }))

      const { out } = await runCli(['add', 'codex:helper'])
      expect(out).toMatch(/added 1 agents to/)
      // it joined the newer run, not the older one
      expect(listAgents('new').some(agent => agent.nickname === 'helper')).toBe(true)
      expect(listAgents('old').some(agent => agent.nickname === 'helper')).toBe(false)
    })

    it('keeps colons in the model part of an agent spec', async () => {
      wireTmux()
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('rr'))
      writeAgent(makeAgent('rr-root', 'rr', { role: 'root', id: 'rr-root' }))

      await runCli(['add', 'hermes:review:anthropic:claude-opus-4-8', 'cc:helper:opus'])

      const agents = listAgents('rr')
      expect(agents.find(agent => agent.nickname === 'review')!.model).toBe('anthropic:claude-opus-4-8')
      expect(agents.find(agent => agent.nickname === 'helper')!.model).toBe('opus')
    })

    it('targets a specific run with --run', async () => {
      wireTmux()
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('old', { started_at: '2026-01-01T00:00:00.000Z' }))
      writeAgent(makeAgent('old-root', 'old', { role: 'root', id: 'old-root' }))
      writeRun(makeRun('new', { started_at: '2026-02-01T00:00:00.000Z' }))
      writeAgent(makeAgent('new-root', 'new', { role: 'root', id: 'new-root' }))

      await runCli(['add', 'codex:helper', '--run', 'old'])
      expect(listAgents('old').some(agent => agent.nickname === 'helper')).toBe(true)
      expect(listAgents('new').some(agent => agent.nickname === 'helper')).toBe(false)
    })

    it('errors when there is no active workspace', async () => {
      wireTmux()
      await expect(runCli(['add', 'codex'])).rejects.toThrow()
    })

    it('errors when no agent spec is given', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('rr'))
      writeAgent(makeAgent('rr-root', 'rr', { role: 'root', id: 'rr-root' }))
      await expect(runCli(['add'])).rejects.toThrow()
    })

    it('adds no agent when the batch would go over max_agents', async () => {
      wireTmux()
      writeFileSync(join(tmpDir, 'config.json'), JSON.stringify({ version: 2, global: { max_agents: 2 } }), 'utf-8')
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('rr'))
      writeAgent(makeAgent('rr-root', 'rr', { role: 'root', id: 'rr-root' }))

      const error = await runCli(['add', 'codex:a', 'codex:b', '--run', 'rr']).catch((err: unknown) => err)
      expect(error).toBeInstanceOf(Error)
      expect((error as { cliErr: string }).cliErr).toContain('would exceed the agent cap (2, 1 running)')
      expect(listAgents('rr').map(agent => agent.id)).toEqual(['rr-root'])
    })
  })

  describe('remote control', () => {
    it('send pastes text into an agent pane', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('s1'))
      writeAgent(makeAgent('s1-a', 's1'))

      const { out } = await runCli(['send', 's1-a', 'hello', 'world'])
      expect(out).toMatch(/sent to/)
      // The real driver passes the pasted text as the execFileSync `input` option.
      const load = execFileSync.mock.calls.find(c => tmuxCmdName(c) === 'load-buffer')
      expect((load?.[2] as { input?: string })?.input).toBe('hello world')
    })

    it('key sends a single keypress', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('k1'))
      writeAgent(makeAgent('k1-a', 'k1'))

      const { out } = await runCli(['key', 'k1-a', 'enter'])
      expect(out).toMatch(/sent enter to/)
      const sent = execFileSync.mock.calls.find(c => tmuxCmdName(c) === 'send-keys')
      expect(sent && tmuxCallArgs(sent)).toEqual(['send-keys', '-t', '%1', 'Enter'])
    })

    it('key rejects an unsupported key', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('k2'))
      writeAgent(makeAgent('k2-a', 'k2'))

      await expect(runCli(['key', 'k2-a', 'f13'])).rejects.toThrow(/process\.exit/)
    })

    it('interrupt sends ctrl-c', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('i1'))
      writeAgent(makeAgent('i1-a', 'i1'))

      const { out } = await runCli(['interrupt', 'i1-a'])
      expect(out).toMatch(/interrupted/)
      const sent = execFileSync.mock.calls.find(c => tmuxCmdName(c) === 'send-keys')
      expect(sent && tmuxCallArgs(sent)).toEqual(['send-keys', '-t', '%1', 'C-c'])
    })

    it('send --json prints resolved agent_id and nickname without echoing submitted text', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('sj-run'))
      writeAgent(makeAgent('sj-agent-full-id-1234', 'sj-run', { nickname: 'scout' }))

      const { out } = await runCli(['send', 'sj-agent', 'super-secret-payload', '--json'])
      const parsed = JSON.parse(out) as Record<string, unknown>
      expect(parsed).toEqual({ agent_id: 'sj-agent-full-id-1234', nickname: 'scout' })
      expect(out).not.toContain('super-secret-payload')
    })

    it('key --json prints resolved agent_id, nickname, and accepted key', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('kj-run'))
      writeAgent(makeAgent('kj-agent-full-id-5678', 'kj-run', { nickname: 'pilot' }))

      const { out } = await runCli(['key', 'kj-agent', 'enter', '--json'])
      const parsed = JSON.parse(out) as Record<string, unknown>
      expect(parsed).toEqual({ agent_id: 'kj-agent-full-id-5678', nickname: 'pilot', key: 'enter' })
    })

    it('interrupt --json prints resolved agent_id and nickname', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('ij-run'))
      writeAgent(makeAgent('ij-agent-full-id-9012', 'ij-run', { nickname: 'anchor' }))

      const { out } = await runCli(['interrupt', 'ij-agent', '--json'])
      const parsed = JSON.parse(out) as Record<string, unknown>
      expect(parsed).toEqual({ agent_id: 'ij-agent-full-id-9012', nickname: 'anchor' })
    })
  })

  describe('stop and kill --json', () => {
    it('prints the ended run record as JSON for stop --yes --json', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('sj1'))
      writeAgent(makeAgent('sj1-a', 'sj1'))

      const { out } = await runCli(['stop', 'sj1', '--yes', '--json'])
      const record = JSON.parse(out) as { id: string; status: string; ended_at: string | null }
      expect(record.id).toBe('sj1')
      expect(record.status).toBe('ended')
      expect(record.ended_at).not.toBeNull()
    })

    it('prints the agent record as JSON for kill --yes --json', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('kj1'))
      writeAgent(makeAgent('kj1-a', 'kj1'))
      writeAgent(makeAgent('kj1-b', 'kj1'))

      const { out } = await runCli(['kill', 'kj1-a', '--yes', '--json'])
      const record = JSON.parse(out) as { id: string; ended_at: string | null }
      expect(record.id).toBe('kj1-a')
      expect(record.ended_at).not.toBeNull()
    })

    it('refuses stop and kill --json without --yes and prints nothing on stdout', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('nj1'))
      writeAgent(makeAgent('nj1-a', 'nj1'))

      await expect(runCli(['stop', 'nj1', '--json'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'refusing to stop run without --yes or ALLOW_DESTRUCTIVE=1',
        cliOut: '',
      })

      await expect(runCli(['kill', 'nj1-a', '--json'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'refusing to stop agent without --yes or ALLOW_DESTRUCTIVE=1',
        cliOut: '',
      })
    })
  })

  describe('empty ids', () => {
    // `stop "$RUN" --yes` with RUN unset reaches the CLI as an empty argument.
    it.each([
      { args: ['stop', '', '--yes'], error: 'a run id is required' },
      { args: ['kill', '', '--yes'], error: 'an agent id is required' },
      { args: ['delete-run', '', '--yes'], error: 'a run id is required' },
      { args: ['approve', ''], error: 'an approval id is required' },
      { args: ['deny', ''], error: 'an approval id is required' },
      { args: ['add', 'codex', '--run', ''], error: 'a run id is required' },
      { args: ['spawn', 'codex', '--run', ''], error: 'a run id is required' },
      { args: ['agents', ''], error: 'a run id is required' },
    ])('refuses $args and leaves the only run, agent and approval alone', async ({ args, error }) => {
      wireTmux()
      const { writeRun, writeAgent, listRuns, listAgents } = await import('../src/core/runs.js')
      const { createRunApproval, listRunApprovals } = await import('../src/core/approvals.js')
      writeRun(makeRun('only'))
      writeAgent(makeAgent('only-a', 'only'))
      createRunApproval({ agent_id: 'only-a', action: 'deploy', summary: 'ship it' })

      await expect(runCli(args)).rejects.toMatchObject({ message: 'process.exit(1)', cliErr: error })
      expect(listRuns().map(run => [run.id, run.status])).toEqual([['only', 'running']])
      expect(listAgents().map(agent => [agent.id, agent.ended_at])).toEqual([['only-a', null]])
      expect(listRunApprovals().map(approval => approval.status)).toEqual(['pending'])
    })

    it('refuses an empty delete-history id and keeps the only record', async () => {
      const { writeRun, archiveAndRemoveRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('kept', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      archiveAndRemoveRun('kept', 'ended')

      await expect(runCli(['delete-history', '', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'a history id is required',
      })
      expect(listRunHistory().map(record => record.id)).toEqual(['kept'])
    })
  })

  describe('delete commands --json', () => {
    it('prints the deleted agent record for delete --yes --json', async () => {
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('dj1'))
      writeAgent(makeAgent('dj1-a', 'dj1', { ended_at: '2026-01-01T01:00:00.000Z', task_status: 'done' }))
      const [agent] = listAgents('dj1')

      const { out } = await runCli(['delete', 'dj1-a', '--yes', '--json'])
      expect(JSON.parse(out)).toEqual(agent)
      expect(listAgents('dj1')).toHaveLength(0)
    })

    it('prints the archived history record for delete-run --yes --json', async () => {
      const { writeRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('drj1', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))

      const { out } = await runCli(['delete-run', 'drj1', '--yes', '--json'])
      expect(JSON.parse(out)).toEqual(listRunHistory().find(record => record.id === 'drj1'))
    })

    it('prints the deleted history record for delete-history --yes --json', async () => {
      const { writeRun, archiveAndRemoveRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('dhj1', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      const record = archiveAndRemoveRun('dhj1', 'ended')

      const { out } = await runCli(['delete-history', 'dhj1', '--yes', '--json'])
      expect(JSON.parse(out)).toEqual(record)
      expect(listRunHistory()).toHaveLength(0)
    })

    it('prints the deleted preset for delete-preset --yes --json', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { listPresets } = await import('../src/core/store.js')
      writeRun(makeRun('dpj1'))
      writeAgent(makeAgent('dpj1-root', 'dpj1', { role: 'root', nickname: 'lead', provider: 'cc', task: '' }))
      await runCli(['save-preset', 'dpj1', 'json-team'])
      const preset = listPresets().find(preset => preset.name === 'json-team')

      const { out } = await runCli(['delete-preset', 'json-team', '--yes', '--json'])
      expect(JSON.parse(out)).toEqual(preset)
      expect(listPresets()).toHaveLength(0)
    })

    it('refuses without --yes and prints no JSON on failure', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('dnj1'))
      writeAgent(makeAgent('dnj1-a', 'dnj1', { ended_at: '2026-01-01T01:00:00.000Z', task_status: 'done' }))

      for (const [args, command] of [
        [['delete', 'dnj1-a'], 'delete agent'],
        [['delete-run', 'dnj1'], 'delete run'],
        [['delete-history', 'dnj1'], 'delete history record'],
        [['delete-preset', 'dnj1'], 'delete preset'],
      ] as const) {
        await expect(runCli([...args, '--json'])).rejects.toMatchObject({
          message: 'process.exit(1)',
          cliErr: `refusing to ${command} without --yes or ALLOW_DESTRUCTIVE=1`,
          cliOut: '',
        })
      }

      await expect(runCli(['delete-run', 'dnj1', '--yes', '--json'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/Stop run before deleting/),
        cliOut: '',
      })
    })
  })

  describe('delete agent', () => {
    it('deletes an ended agent with --yes', async () => {
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('d1'))
      writeAgent(makeAgent('d1-a', 'd1', { ended_at: '2026-01-01T01:00:00.000Z', task_status: 'done' }))

      const { out } = await runCli(['delete', 'd1-a', '--yes'])
      expect(out).toMatch(/deleted/)
      expect(listAgents('d1')).toHaveLength(0)
    })

    it('refuses to delete an agent without --yes', async () => {
      const { writeRun, writeAgent, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('d2'))
      writeAgent(makeAgent('d2-a', 'd2', { ended_at: '2026-01-01T01:00:00.000Z', task_status: 'done' }))

      await expect(runCli(['delete', 'd2-a'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/without --yes/),
        cliOut: '',
      })
      expect(listAgents('d2')).toHaveLength(1)
    })
  })

  describe('delete-run', () => {
    it('deletes an ended run with --yes', async () => {
      const { writeRun, listRuns, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('dr1', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))

      const { out } = await runCli(['delete-run', 'dr1', '--yes'])
      expect(out).toMatch(/deleted/)
      expect(listRuns()).toHaveLength(0)
      expect(listRunHistory().map(r => r.id)).toContain('dr1')
    })

    it('refuses to delete a run without --yes', async () => {
      const { writeRun } = await import('../src/core/runs.js')
      writeRun(makeRun('dr2', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))

      await expect(runCli(['delete-run', 'dr2'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/without --yes/),
        cliOut: '',
      })
    })

    it('refuses to delete a still-running run even with --yes', async () => {
      const { writeRun, listRuns } = await import('../src/core/runs.js')
      writeRun(makeRun('dr3'))

      await expect(runCli(['delete-run', 'dr3', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/Stop run before deleting/),
        cliOut: '',
      })
      expect(listRuns()).toHaveLength(1)
    })

    it('deletes the same ended run by its full id or a unique 8-character prefix', async () => {
      const { writeRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('runpre-a-full', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      writeRun(makeRun('runpre-b-full', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))

      const { out } = await runCli(['delete-run', 'runpre-a', '--yes'])
      expect(out).toMatch(/deleted runpre-a/)
      expect(listRunHistory().map(r => r.id)).toEqual(['runpre-a-full'])

      await runCli(['delete-run', 'runpre-b-full', '--yes'])
      expect(listRunHistory().map(r => r.id).sort()).toEqual(['runpre-a-full', 'runpre-b-full'])
    })

    it('rejects an ambiguous run prefix and deletes nothing', async () => {
      const { writeRun, readRun, listRunHistory } = await import('../src/core/runs.js')
      for (const id of ['ambrun-aaaa', 'ambrun-bbbb']) {
        writeRun(makeRun(id, { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      }

      await expect(runCli(['delete-run', 'ambrun', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/ambiguous run id: ambrun-(aaaa|bbbb), ambrun-(aaaa|bbbb)/),
        cliOut: '',
      })
      expect(readRun('ambrun-aaaa').id).toBe('ambrun-aaaa')
      expect(readRun('ambrun-bbbb').id).toBe('ambrun-bbbb')
      expect(listRunHistory()).toHaveLength(0)
    })

    it('refuses a still-running run named by its prefix', async () => {
      const { writeRun, listRuns } = await import('../src/core/runs.js')
      writeRun(makeRun('liverun-1234'))

      await expect(runCli(['delete-run', 'liverun', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/Stop run before deleting/),
        cliOut: '',
      })
      expect(listRuns()).toHaveLength(1)
    })

    it('reports an unknown run id', async () => {
      await expect(runCli(['delete-run', 'no-such-run', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/Run not found: no-such-run/),
        cliOut: '',
      })
    })
  })

  describe('history', () => {
    it('lists run history as JSON', async () => {
      const { writeRun, archiveAndRemoveRun } = await import('../src/core/runs.js')
      writeRun(makeRun('h1', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      archiveAndRemoveRun('h1', 'ended')

      const { out } = await runCli(['history', '--json'])
      const records = JSON.parse(out) as Array<{ id: string }>
      expect(records.map(r => r.id)).toContain('h1')
    })

    async function seedHistory(): Promise<void> {
      const { writeRun, archiveAndRemoveRun } = await import('../src/core/runs.js')
      const dir = join(tmpDir, 'history', 'runs')
      mkdirSync(dir, { recursive: true })
      // Archived oldest first, so the newest-first order is old-ended, mid-stale, new-ended.
      const seeds = [
        { id: 'old-ended', status: 'ended', archived_at: '2026-01-01T00:00:00.000Z' },
        { id: 'mid-stale', status: 'stale', archived_at: '2026-01-02T00:00:00.000Z' },
        { id: 'new-ended', status: 'ended', archived_at: '2026-01-03T00:00:00.000Z' },
      ] as const
      for (const seed of seeds) {
        writeRun(makeRun(seed.id, { status: 'ended', ended_at: seed.archived_at }))
        const record = archiveAndRemoveRun(seed.id, seed.status)
        writeFileSync(join(dir, `${seed.id}.json`), JSON.stringify({ ...record, archived_at: seed.archived_at }))
      }
    }

    async function historyIds(args: string[]): Promise<string[]> {
      const { out } = await runCli(['history', ...args, '--json'])
      return (JSON.parse(out) as Array<{ id: string }>).map(r => r.id)
    }

    it('filters history by status', async () => {
      await seedHistory()
      expect(await historyIds(['--status', 'stale'])).toEqual(['mid-stale'])
      expect(await historyIds(['--status', 'ended'])).toEqual(['new-ended', 'old-ended'])

      const { out } = await runCli(['history', '--status', 'stale'])
      expect(out).toContain('mid-stale')
      expect(out).not.toContain('ended')
    })

    it('limits history to the newest records after the status filter', async () => {
      await seedHistory()
      expect(await historyIds([])).toEqual(['new-ended', 'mid-stale', 'old-ended'])
      expect(await historyIds(['--limit', '2'])).toEqual(['new-ended', 'mid-stale'])
      expect(await historyIds(['--status', 'ended', '--limit', '1'])).toEqual(['new-ended'])

      const { out } = await runCli(['history', '--limit', '1'])
      expect(out.trim().split('\n')).toHaveLength(1)
      expect(out).toContain('new-ended')
    })

    it('rejects an unknown status and a non-positive limit', async () => {
      await seedHistory()
      await expect(runCli(['history', '--status', 'nope'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringContaining('--status'),
        cliOut: '',
      })
      for (const limit of ['0', '-1', 'two']) {
        await expect(runCli(['history', '--limit', limit])).rejects.toMatchObject({
          message: 'process.exit(1)',
          cliErr: expect.stringContaining('--limit'),
          cliOut: '',
        })
      }
    })

    it('deletes a history record with --yes and refuses without it', async () => {
      const { writeRun, archiveAndRemoveRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('h2', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      archiveAndRemoveRun('h2', 'ended')

      await expect(runCli(['delete-history', 'h2'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/without --yes/),
        cliOut: '',
      })
      expect(listRunHistory().map(r => r.id)).toContain('h2')

      const { out } = await runCli(['delete-history', 'h2', '--yes'])
      expect(out).toMatch(/deleted history/)
      expect(listRunHistory()).toHaveLength(0)
    })

    it('accepts a unique 8-character prefix for delete-history', async () => {
      const { writeRun, archiveAndRemoveRun, listRunHistory } = await import('../src/core/runs.js')
      writeRun(makeRun('prefix-a-1111', { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
      archiveAndRemoveRun('prefix-a-1111', 'ended')

      const { out } = await runCli(['delete-history', 'prefix-a', '--yes'])
      expect(out).toMatch(/deleted history/)
      expect(listRunHistory()).toHaveLength(0)
    })

    it('rejects an ambiguous history prefix and deletes nothing', async () => {
      const { writeRun, archiveAndRemoveRun, listRunHistory } = await import('../src/core/runs.js')
      for (const id of ['ambig-aaaa-1111', 'ambig-bbbb-2222']) {
        writeRun(makeRun(id, { status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' }))
        archiveAndRemoveRun(id, 'ended')
      }

      await expect(runCli(['delete-history', 'ambig', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/ambiguous history id: ambig-(aaaa-1111|bbbb-2222), ambig-(aaaa-1111|bbbb-2222)/),
        cliOut: '',
      })
      expect(listRunHistory()).toHaveLength(2)
    })

    it('reports an unknown history id', async () => {
      await expect(runCli(['delete-history', 'no-such-record', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/history record not found: no-such-record/),
        cliOut: '',
      })
    })
  })

  describe('runs filters', () => {
    function mockRunSessions(sessions: string[]): void {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if (file === 'tmux' && args[0] === 'list-sessions') return sessions.join('\n')
        return ''
      })
    }

    async function seedRuns(): Promise<void> {
      const { writeRun } = await import('../src/core/runs.js')
      writeRun(makeRun('live1', { name: 'Live Alpha' }))
      writeRun(makeRun('stale1', { name: 'Stale Beta' }))
    }

    it('filters running and stale runs by --status', async () => {
      mockRunSessions(['reeves-live1'])
      await seedRuns()
      const running = JSON.parse((await runCli(['runs', '--json', '--status', 'running'])).out) as Array<{ id: string, view_status: string }>
      expect(running.map(run => run.id)).toEqual(['live1'])
      expect(running[0]?.view_status).toBe('running')
      const stale = JSON.parse((await runCli(['runs', '--json', '--status', 'stale'])).out) as Array<{ id: string, view_status: string }>
      expect(stale.map(run => run.id)).toEqual(['stale1'])
      expect(stale[0]?.view_status).toBe('stale')
    })

    it('filters by a case-insensitive --name substring alone and with --status', async () => {
      mockRunSessions(['reeves-live1'])
      await seedRuns()
      const byName = JSON.parse((await runCli(['runs', '--json', '--name', 'ALPHA'])).out) as Array<{ id: string }>
      expect(byName.map(run => run.id)).toEqual(['live1'])
      const both = JSON.parse((await runCli(['runs', '--json', '--status', 'stale', '--name', 'beta'])).out) as Array<{ id: string }>
      expect(both.map(run => run.id)).toEqual(['stale1'])
      const none = JSON.parse((await runCli(['runs', '--json', '--status', 'running', '--name', 'beta'])).out) as Array<{ id: string }>
      expect(none).toEqual([])
    })

    it('applies the same filters to text and JSON output', async () => {
      mockRunSessions(['reeves-live1'])
      await seedRuns()
      const json = JSON.parse((await runCli(['runs', '--json', '--status', 'stale', '--name', 'beta'])).out) as Array<{ id: string }>
      const text = (await runCli(['runs', '--status', 'stale', '--name', 'beta'])).out
      expect(json.map(run => run.id)).toEqual(['stale1'])
      expect(text).toContain('Stale Beta')
      expect(text).toContain('stale1')
      expect(text).not.toContain('Live Alpha')
    })

    it('rejects an unknown --status with a usage error', async () => {
      await expect(runCli(['runs', '--status', 'paused'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'invalid --status: paused (allowed: running, stale)',
        cliOut: '',
      })
    })
  })

  describe('providers', () => {
    it('lists providers with availability as JSON', async () => {
      execFileSync.mockImplementation(() => { throw new Error('which: not found') })
      const { out } = await runCli(['providers', '--json'])
      const providers = JSON.parse(out) as Array<{ id: string; name: string; available: boolean; color: string; aliases: string[] }>
      const cc = providers.find(p => p.id === 'cc')!
      expect(cc.name).toBe('Claude Code')
      expect(cc.available).toBe(false)
      expect(cc.color).toMatch(/^#/)
      for (const p of providers) {
        expect(p.aliases.length).toBeGreaterThan(0)
        expect(p.aliases).toContain(p.id)
      }
      expect(cc.aliases).toContain('claude')
    })

    it('lists aliases that differ from the id in text output', async () => {
      execFileSync.mockImplementation(() => { throw new Error('which: not found') })
      const { out } = await runCli(['providers'])
      const ccLine = out.match(/^\S+\s+cc\s.*$/m)![0]
      expect(ccLine).toMatch(/\(aliases: .*\bclaude\b/)
      expect(ccLine).not.toContain('aliases: cc')
      // hermes only has its own id as an alias, so no alias suffix is printed.
      const hermesLine = out.match(/^\S+\s+hermes\s.*$/m)![0]
      expect(hermesLine).not.toContain('aliases:')
    })

    it('filters to available providers in text, JSON, and with --models', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if (file === 'which' && args[0] === 'claude') return '/usr/bin/claude'
        throw new Error('which: not found')
      })
      const { out: json } = await runCli(['providers', '--available', '--json'])
      const providers = JSON.parse(json) as Array<{ id: string; available: boolean }>
      expect(providers.map(provider => provider.id)).toEqual(['cc'])
      expect(providers[0]?.available).toBe(true)

      const { out: text } = await runCli(['providers', '--available'])
      expect(text).toMatch(/^ok\s+cc\s/m)
      expect(text).not.toMatch(/^--\s/m)
      expect((await runCli(['providers'])).out).toMatch(/^--\s+codex\s/m)

      const { out: withModels } = await runCli(['providers', '--available', '--models'])
      expect(withModels).toMatch(/^ok\s+cc\s/m)
      expect(withModels).not.toMatch(/^--\s/m)
      expect(withModels.split('\n').some(line => line.startsWith('      '))).toBe(true)
    })

    it('detects amp and auggie binaries and reports their aliases in JSON and text output', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && (args[0] === 'amp' || args[0] === 'auggie')) return `/usr/bin/${args[0]}`
        throw new Error('which: not found')
      })
      const { out: json } = await runCli(['providers', '--json'])
      const providers = JSON.parse(json) as Array<{ id: string; available: boolean; aliases: string[]; models: string[]; supports_effort: boolean }>
      const amp = providers.find(p => p.id === 'amp')!
      const auggie = providers.find(p => p.id === 'auggie')!
      expect(amp).toMatchObject({ available: true, supports_effort: true })
      expect(amp.aliases).toEqual(expect.arrayContaining(['amp', 'ampcode', 'sourcegraph amp']))
      expect(amp.models.length).toBeGreaterThan(0)
      expect(auggie).toMatchObject({ available: true, supports_effort: true })
      expect(auggie.aliases).toEqual(expect.arrayContaining(['auggie', 'augment', 'augment code']))
      expect(auggie.models).toEqual([])

      const { out: text } = await runCli(['providers'])
      const ampLine = text.match(/^ok\s+amp\s.*$/m)![0]
      expect(ampLine).toMatch(/aliases:.*\bampcode\b/)
      const auggieLine = text.match(/^ok\s+auggie\s.*$/m)![0]
      expect(auggieLine).toMatch(/aliases:.*\baugment code\b/)
    })
  })

  describe('tools', () => {
    const toolKeys = ['PERPLEXITY_API_KEY', 'PPLX_SDK_BASE_URL', 'PPLX_SDK_API_KEY', 'XDG_CONFIG_HOME', 'HF_TOKEN', 'OLLAMA_API_KEY'] as const
    const savedKeys = new Map<string, string | undefined>()
    let savedHome: string | undefined
    let tmpHome: string

    beforeEach(() => {
      for (const key of toolKeys) {
        savedKeys.set(key, process.env[key])
        delete process.env[key]
      }
      // Point home at an empty dir so the pplx credentials-file probe cannot
      // pick up the real machine's state.
      tmpHome = mkdtempSync(join(tmpdir(), 'reeves-cli-tools-'))
      savedHome = process.env.HOME
      process.env.HOME = tmpHome
    })

    afterEach(() => {
      for (const [key, value] of savedKeys) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      if (savedHome === undefined) delete process.env.HOME
      else process.env.HOME = savedHome
      rmSync(tmpHome, { recursive: true, force: true })
    })

    it('lists helper tools with install and state as JSON', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && args[0] === 'hf') return Buffer.from('/usr/local/bin/hf\n')
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['tools', '--json'])
      const tools = JSON.parse(out) as Array<{ id: string; display_name: string; installed: boolean; state: string; state_means: string; example: string }>
      expect(tools.map(tool => tool.id)).toEqual(['pplx', 'colab', 'firebase', 'hf', 'ollama'])

      const hf = tools.find(tool => tool.id === 'hf')!
      expect(hf.display_name).toBe('Hugging Face CLI')
      expect(hf.installed).toBe(true)
      expect(hf.state).toBe('no') // no HF_TOKEN, and the mocked probe exits 1
      expect(hf.state_means).toBe('signed in')
      expect(hf.example).toMatch(/^hf /)

      const pplx = tools.find(tool => tool.id === 'pplx')!
      expect(pplx.installed).toBe(false)
      expect(pplx.state).toBe('no') // no key in the env, no credentials file under the temp home

      const ollama = tools.find(tool => tool.id === 'ollama')!
      expect(ollama.state_means).toBe('reachable')
      expect(ollama.example).toMatch(/[-:]cloud/)
    })

    it('prints a text catalogue with purpose and example lines', async () => {
      execFileSync.mockImplementation(() => { throw new Error('which: not found') })
      const { out } = await runCli(['tools'])
      expect(out).toMatch(/--\s+pplx\s+Perplexity CLI\s+not installed/)
      expect(out).toMatch(/Web search and page snippets from Perplexity/)
      expect(out).toMatch(/ollama run gemma4:31b-cloud/)
      expect(out).toMatch(/Ollama\s+not installed/)
    })

    it('prints the sign-in state only for installed tools', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && args[0] === 'hf') return Buffer.from('/usr/local/bin/hf\n')
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['tools'])
      expect(out).toMatch(/ok\s+hf\s+Hugging Face CLI\s+signed in: no/)
      expect(out).toMatch(/--\s+pplx\s+Perplexity CLI\s+not installed/)
      expect(out).not.toMatch(/Perplexity CLI\s+signed in/)
    })
  })

  describe('approvals', () => {
    it('lists pending approvals as JSON', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval } = await import('../src/core/approvals.js')
      writeRun(makeRun('ap1'))
      writeAgent(makeAgent('ap1-a', 'ap1'))
      const approval = createRunApproval({ agent_id: 'ap1-a', action: 'deploy', summary: 'ship it', risk: 'high' })

      const { out } = await runCli(['approvals', '--json'])
      const items = JSON.parse(out) as Array<{ id: string; status: string }>
      expect(items.map(i => i.id)).toContain(approval.id)
    })

    it('filters by run and status, and names the status when empty', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval, resolveRunApproval } = await import('../src/core/approvals.js')
      // Ids share a prefix so `ap5` resolves by prefix, not exact id.
      writeRun(makeRun('ap5deadbeef'))
      writeAgent(makeAgent('ap5-a', 'ap5deadbeef'))
      writeRun(makeRun('ap6deadbeef'))
      writeAgent(makeAgent('ap6-a', 'ap6deadbeef'))
      const pending = createRunApproval({ agent_id: 'ap5-a', action: 'deploy', summary: 'ship it' })
      const denied = createRunApproval({ agent_id: 'ap5-a', action: 'rollback', summary: 'revert it' })
      resolveRunApproval(denied.id, 'denied')
      const other = createRunApproval({ agent_id: 'ap6-a', action: 'deploy', summary: 'other run' })

      const byRun = await runCli(['approvals', '--run', 'ap5dead'])
      expect(byRun.out).toContain(pending.id.slice(0, 8))
      expect(byRun.out).not.toContain(other.id.slice(0, 8))

      const byStatus = await runCli(['approvals', '--status', 'denied'])
      expect(byStatus.out).toContain(denied.id.slice(0, 8))
      expect(byStatus.out).not.toContain(pending.id.slice(0, 8))

      const runJson = JSON.parse((await runCli(['approvals', '--run', 'ap5dead', '--json'])).out) as Array<{ id: string }>
      expect(runJson.map(item => item.id)).toEqual([pending.id])

      // A run name with the denied status: the other run's denied approval
      // must not leak through the intersection of the two filters.
      const otherRun = JSON.parse(
        (await runCli(['approvals', '--run', 'run-ap6deadbeef', '--status', 'denied', '--json'])).out,
      ) as Array<{ id: string }>
      expect(otherRun).toEqual([])

      const empty = await runCli(['approvals', '--status', 'expired'])
      expect(empty.out).toBe('no expired approvals')
    })

    it('rejects an unknown status or run', async () => {
      await expect(runCli(['approvals', '--status', 'nope'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringContaining('--status must be one of pending, approved, denied, expired'),
        cliOut: '',
      })

      await expect(runCli(['approvals', '--run', 'no-such-run'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringContaining('run not found: no-such-run'),
        cliOut: '',
      })
    })

    it('filters by risk and composes with run, status, and JSON', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval, resolveRunApproval } = await import('../src/core/approvals.js')
      writeRun(makeRun('ap7deadbeef'))
      writeAgent(makeAgent('ap7-a', 'ap7deadbeef'))
      writeRun(makeRun('ap8deadbeef'))
      writeAgent(makeAgent('ap8-a', 'ap8deadbeef'))
      const high = createRunApproval({ agent_id: 'ap7-a', action: 'deploy', summary: 'ship it', risk: 'high' })
      const medium = createRunApproval({ agent_id: 'ap7-a', action: 'rollback', summary: 'revert it', risk: 'medium' })
      const low = createRunApproval({ agent_id: 'ap8-a', action: 'lint', summary: 'format it', risk: 'low' })
      const deniedHigh = createRunApproval({ agent_id: 'ap7-a', action: 'drop', summary: 'drop it', risk: 'high' })
      resolveRunApproval(deniedHigh.id, 'denied')

      const byRisk = await runCli(['approvals', '--risk', 'high'])
      expect(byRisk.out).toContain(high.id.slice(0, 8))
      expect(byRisk.out).not.toContain(medium.id.slice(0, 8))
      expect(byRisk.out).not.toContain(low.id.slice(0, 8))
      expect(byRisk.out).not.toContain(deniedHigh.id.slice(0, 8))

      const omitted = JSON.parse((await runCli(['approvals', '--json'])).out) as Array<{ id: string }>
      expect(omitted.map(item => item.id).sort()).toEqual([high.id, medium.id, low.id].sort())

      const composed = JSON.parse(
        (await runCli(['approvals', '--run', 'ap7dead', '--status', 'pending', '--risk', 'high', '--json'])).out,
      ) as Array<{ id: string; risk: string }>
      expect(composed.map(item => item.id)).toEqual([high.id])
      expect(composed.every(item => item.risk === 'high')).toBe(true)

      const deniedByRisk = JSON.parse(
        (await runCli(['approvals', '--status', 'denied', '--risk', 'high', '--json'])).out,
      ) as Array<{ id: string }>
      expect(deniedByRisk.map(item => item.id)).toEqual([deniedHigh.id])
    })

    it('rejects an unknown risk and lists the allowed values', async () => {
      await expect(runCli(['approvals', '--risk', 'severe'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringContaining('--risk must be one of low, medium, high'),
        cliOut: '',
      })
    })

    it('approve resolves a pending approval', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval, readRunApproval } = await import('../src/core/approvals.js')
      writeRun(makeRun('ap2'))
      writeAgent(makeAgent('ap2-a', 'ap2'))
      const approval = createRunApproval({ agent_id: 'ap2-a', action: 'deploy', summary: 'ship it' })

      const { out } = await runCli(['approve', approval.id, 'looks good'])
      expect(out).toMatch(/approved/)
      const reloaded = readRunApproval('ap2', approval.id)
      expect(reloaded.status).toBe('approved')
      expect(reloaded.decision_note).toBe('looks good')
    })

    it('deny resolves a pending approval', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval, readRunApproval } = await import('../src/core/approvals.js')
      writeRun(makeRun('ap3'))
      writeAgent(makeAgent('ap3-a', 'ap3'))
      const approval = createRunApproval({ agent_id: 'ap3-a', action: 'deploy', summary: 'ship it' })

      const { out } = await runCli(['deny', approval.id])
      expect(out).toMatch(/denied/)
      expect(readRunApproval('ap3', approval.id).status).toBe('denied')
    })

    it('approve --json and deny --json print the resolved approval record and report errors on stderr only', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { createRunApproval } = await import('../src/core/approvals.js')
      writeRun(makeRun('ap4'))
      writeAgent(makeAgent('ap4-a', 'ap4'))
      const first = createRunApproval({ agent_id: 'ap4-a', action: 'deploy', summary: 'ship it', risk: 'high' })
      const second = createRunApproval({ agent_id: 'ap4-a', action: 'rollback', summary: 'revert it', risk: 'medium' })

      const approved = await runCli(['approve', first.id, 'shipped cleanly', '--json'])
      expect(JSON.parse(approved.out)).toMatchObject({
        id: first.id,
        run_id: 'ap4',
        agent_id: 'ap4-a',
        action: 'deploy',
        risk: 'high',
        status: 'approved',
        decision_note: 'shipped cleanly',
      })

      const denied = await runCli(['deny', second.id, 'hold on', '--json'])
      expect(JSON.parse(denied.out)).toMatchObject({
        id: second.id,
        run_id: 'ap4',
        agent_id: 'ap4-a',
        action: 'rollback',
        risk: 'medium',
        status: 'denied',
        decision_note: 'hold on',
      })

      const failure = await runCli(['approve', 'missing-id', '--json']).then(
        () => null,
        (error: Error & { cliOut?: string, cliErr?: string }) => error,
      )
      expect(failure?.message).toMatch(/process\.exit\(1\)/)
      expect(failure?.cliOut).toBe('')
      expect(failure?.cliErr).toBeTruthy()
    })
  })

  describe('mcp hosts', () => {
    it('hosts lists host CLIs with attach state as JSON', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && args[0] === 'claude') return Buffer.from('/usr/bin/claude\n')
        if (file === 'claude' && args[1] === 'list') return 'reevesagents: reevesagents mcp - connected'
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['hosts', '--json'])
      const hosts = JSON.parse(out) as Array<{ key: string; installed: boolean; attached: boolean }>
      const cc = hosts.find(h => h.key === 'cc')!
      expect(cc).toMatchObject({ installed: true, attached: true })
    })

    it('attach with a cli attaches one host', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && args[0] === 'claude') return Buffer.from('/usr/bin/claude\n')
        if (file === 'claude' && args[1] === 'list') return ''
        if (file === 'claude' && args[1] === 'add') return ''
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['attach', 'cc'])
      expect(out).toMatch(/ok\s+cc\s+attached/)
      const argv = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')?.[1] as string[]
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
      expect(argv[argv.indexOf('-s') + 1]).toBe('user')
      expect(argv).toContain('--')
      expect(argv[argv.length - 1]).toBe('mcp')
    })

    it('attach without a cli attaches all installed drivable hosts', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where')) return args[0] === 'claude' ? Buffer.from('/usr/bin/claude\n') : (() => { throw new Error('absent') })()
        if (file === 'claude' && args[1] === 'list') return ''
        if (file === 'claude' && args[1] === 'add') return ''
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['attach'])
      expect(out).toMatch(/ok\s+cc/)
    })

    it.each([
      { args: ['attach', '--tools', 'core'], tail: ['mcp', '--tools', 'core'] },
      { args: ['attach', 'cc', '--tools', 'core'], tail: ['mcp', '--tools', 'core'] },
      { args: ['attach', 'cc', '--force', '--tools', 'core'], tail: ['mcp', '--tools', 'core'] },
      { args: ['attach', 'cc', '--force', '--tools', 'full'], tail: ['mcp'] },
    ])('$args registers the requested tool set', async ({ args, tail }) => {
      execFileSync.mockImplementation((file: string, argv: string[]) => {
        if ((file === 'which' || file === 'where') && argv[0] === 'claude') return Buffer.from('/usr/bin/claude\n')
        if (file === 'claude') return ''
        throw new Error(`absent: ${file}`)
      })

      await runCli(args)
      const added = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')?.[1] as string[]
      expect(added.slice(-tail.length)).toEqual(tail)
    })

    it('attach rejects an unknown tool set', async () => {
      await expect(runCli(['attach', 'cc', '--tools', 'bogus'])).rejects.toThrow()
      expect(execFileSync.mock.calls.some(c => c[1]?.[1] === 'add')).toBe(false)
    })

    it('detach removes one host', async () => {
      execFileSync.mockImplementation((file: string, args: string[]) => {
        if ((file === 'which' || file === 'where') && args[0] === 'claude') return Buffer.from('/usr/bin/claude\n')
        if (file === 'claude' && args[1] === 'remove') return ''
        throw new Error(`absent: ${file}`)
      })

      const { out } = await runCli(['detach', 'cc'])
      expect(out).toMatch(/ok\s+cc\s+detached/)
      const removeCall = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'remove')
      expect(removeCall?.[1]).toEqual(['mcp', 'remove', 'reevesagents'])
    })

    describe('--json', () => {
      const claude = { key: 'cc', label: 'Claude Code' }

      beforeEach(() => {
        process.exitCode = undefined
        execFileSync.mockImplementation((file: string, args: string[]) => {
          if ((file === 'which' || file === 'where') && args[0] === 'claude') return Buffer.from('/usr/bin/claude\n')
          if (file === 'claude') return ''
          throw new Error(`absent: ${file}`)
        })
      })

      afterEach(() => {
        process.exitCode = undefined
        vi.doUnmock('../src/surfaces/mcp/installer.js')
      })

      function mockVerify(verify: { ok: boolean; detail: string }) {
        vi.doMock('../src/surfaces/mcp/installer.js', async importOriginal => ({
          ...await importOriginal<typeof import('../src/surfaces/mcp/installer.js')>(),
          verifyServerLaunch: async () => verify,
        }))
      }

      it.each([['attach', 'cc', '--json'], ['attach', '--json']])('%s %s prints the host results and the server check', async (...args) => {
        const verify = { ok: true, detail: 'server started, 8 tools', toolCount: 8 }
        mockVerify(verify)
        const { out } = await runCli(args.filter(Boolean))
        expect(JSON.parse(out)).toEqual({ results: [{ ...claude, ok: true, message: 'attached' }], verify })
        expect(process.exitCode).toBeUndefined()
      })

      it('attach exits 1 when the server does not start', async () => {
        const verify = { ok: false, detail: 'timed out' }
        mockVerify(verify)
        const { out } = await runCli(['attach', 'cc', '--json'])
        expect(JSON.parse(out).verify).toEqual(verify)
        expect(process.exitCode).toBe(1)
      })

      it('attach exits 1 when no host is installed', async () => {
        execFileSync.mockImplementation((file: string) => { throw new Error(`absent: ${file}`) })
        const { out } = await runCli(['attach', '--json'])
        expect(JSON.parse(out)).toEqual({ results: [], verify: null })
        expect(process.exitCode).toBe(1)
      })

      it('detach prints its result and exits 1 on failure', async () => {
        const { out } = await runCli(['detach', 'cc', '--json'])
        expect(JSON.parse(out)).toEqual({ ...claude, ok: true, message: 'detached' })
        expect(process.exitCode).toBeUndefined()

        const { out: failed } = await runCli(['detach', 'codex', '--json'])
        expect(JSON.parse(failed)).toMatchObject({ key: 'codex', ok: false })
        expect(process.exitCode).toBe(1)
      })
    })

    describe('attach exit status', () => {
      const verifyOk = { ok: true, detail: 'server started, 8 tools', toolCount: 8 }
      const verifySpy = vi.fn(async () => verifyOk)

      beforeEach(() => {
        process.exitCode = undefined
        verifySpy.mockClear()
        verifySpy.mockResolvedValue(verifyOk)
        vi.doMock('../src/surfaces/mcp/installer.js', async importOriginal => ({
          ...await importOriginal<typeof import('../src/surfaces/mcp/installer.js')>(),
          verifyServerLaunch: verifySpy,
        }))
      })

      afterEach(() => {
        process.exitCode = undefined
        vi.doUnmock('../src/surfaces/mcp/installer.js')
      })

      function wireHosts(failingBins: string[]) {
        const installed = new Set(['claude', 'codex'])
        execFileSync.mockImplementation((file: string, args: string[]) => {
          if (file === 'which' || file === 'where') {
            const bin = args[0] as string
            if (installed.has(bin)) return Buffer.from(`/usr/bin/${bin}\n`)
            throw new Error(`absent: ${bin}`)
          }
          if (installed.has(file) && args[1] === 'list') return ''
          if (installed.has(file) && args[1] === 'add') {
            if (failingBins.includes(file)) throw new Error(`${file} attach failed`)
            return ''
          }
          throw new Error(`absent: ${file}`)
        })
      }

      it('exits 1 in text mode when one host attaches, another fails, and verification succeeds', async () => {
        wireHosts(['codex'])

        const { out } = await runCli(['attach'])
        expect(process.exitCode).toBe(1)
        expect(verifySpy).toHaveBeenCalledTimes(1)
        expect(out).toMatch(/ok\s+cc\s+attached/)
        expect(out).toMatch(/--\s+codex\s+.*codex attach failed/)
        expect(out).toContain('verified: server started, 8 tools.')
        expect(out).toContain('restart cc (start a new session) to load the tools,')
      })

      it('exits 1 in JSON mode when one host attaches, another fails, and verification succeeds', async () => {
        wireHosts(['codex'])

        const { out } = await runCli(['attach', '--json'])
        expect(process.exitCode).toBe(1)
        expect(verifySpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(out)).toEqual({
          results: [
            { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' },
            { key: 'codex', label: 'Codex CLI', ok: false, message: expect.stringContaining('codex attach failed') },
          ],
          verify: verifyOk,
        })
      })

      it('exits 1 without running verification in text mode when all hosts fail', async () => {
        wireHosts(['claude', 'codex'])

        const { out } = await runCli(['attach'])
        expect(process.exitCode).toBe(1)
        expect(verifySpy).not.toHaveBeenCalled()
        expect(out).toMatch(/--\s+cc\s+.*claude attach failed/)
        expect(out).toMatch(/--\s+codex\s+.*codex attach failed/)
        expect(out).not.toContain('verified:')
      })

      it('exits 1 without running verification in JSON mode when all hosts fail', async () => {
        wireHosts(['claude', 'codex'])

        const { out } = await runCli(['attach', '--json'])
        expect(process.exitCode).toBe(1)
        expect(verifySpy).not.toHaveBeenCalled()
        expect(JSON.parse(out)).toEqual({
          results: [
            { key: 'cc', label: 'Claude Code', ok: false, message: expect.stringContaining('claude attach failed') },
            { key: 'codex', label: 'Codex CLI', ok: false, message: expect.stringContaining('codex attach failed') },
          ],
          verify: null,
        })
      })

      it('keeps exit code unset and existing output when all hosts attach and verification succeeds', async () => {
        wireHosts([])

        const { out: textOut } = await runCli(['attach'])
        expect(process.exitCode).toBeUndefined()
        expect(verifySpy).toHaveBeenCalledTimes(1)
        expect(textOut).toMatch(/ok\s+cc\s+attached/)
        expect(textOut).toMatch(/ok\s+codex\s+attached/)
        expect(textOut).toContain('verified: server started, 8 tools.')
        expect(textOut).toContain('restart cc, codex (start a new session) to load the tools,')

        process.exitCode = undefined
        verifySpy.mockClear()

        const { out: jsonOut } = await runCli(['attach', '--json'])
        expect(process.exitCode).toBeUndefined()
        expect(verifySpy).toHaveBeenCalledTimes(1)
        expect(JSON.parse(jsonOut)).toEqual({
          results: [
            { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' },
            { key: 'codex', label: 'Codex CLI', ok: true, message: 'attached' },
          ],
          verify: verifyOk,
        })
      })
    })
  })

  describe('spawn launch knobs', () => {
    it('passes --auth-mode and --effort to the launch command', async () => {
      wireTmux()
      const { out } = await runCli(['spawn', 'cc', '--auth-mode', 'api-key', '--effort', 'high'])
      expect(out).toMatch(/started/)
      const newWindow = execFileSync.mock.calls.find(c => tmuxCmdName(c) === 'new-window')!
      const shellCommand = String(newWindow[1]![newWindow[1]!.length - 1])
      expect(shellCommand).toContain('--effort')
      expect(shellCommand).toContain('high')
      expect(shellCommand).toContain('--bare')
    })

    it('rejects an invalid --auth-mode or --effort', async () => {
      wireTmux()
      await expect(runCli(['spawn', 'cc', '--auth-mode', 'bogus'])).rejects.toThrow(/process\.exit/)
      await expect(runCli(['spawn', 'cc', '--effort', 'turbo'])).rejects.toThrow(/process\.exit/)
    })
  })

  describe('agents listing', () => {
    it('lists agents as JSON and filtered by run', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('ag'))
      writeAgent(makeAgent('ag-root', 'ag', { role: 'root', nickname: 'lead' }))
      writeAgent(makeAgent('ag-w', 'ag', { role: 'worker', nickname: 'hand', effort: 'high', auth_mode: 'api-key' }))

      const { out } = await runCli(['agents', '--json'])
      const ids = (JSON.parse(out) as Array<{ id: string }>).map(a => a.id)
      expect(ids).toEqual(expect.arrayContaining(['ag-root', 'ag-w']))

      const { out: text } = await runCli(['agents', 'ag'])
      expect(text.split('\n')).toContain('ag-root  ag  root    working  Claude Code     default           lead')
      expect(text.split('\n')).toContain('ag-w  ag  worker  working  Claude Code     default           hand  effort high  api-key')
    })

    it('filters by --status and --provider, combined with each other and the run', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('fa'))
      writeRun(makeRun('fb'))
      writeAgent(makeAgent('fa-root', 'fa', { role: 'root', provider: 'cc', task_status: 'working' }))
      writeAgent(makeAgent('fa-cc', 'fa', { provider: 'cc', task_status: 'failed' }))
      writeAgent(makeAgent('fa-cx', 'fa', { provider: 'codex', task_status: 'failed' }))
      writeAgent(makeAgent('fb-cc', 'fb', { provider: 'cc', task_status: 'failed' }))
      writeAgent(makeAgent('fb-cx', 'fb', { provider: 'codex', task_status: 'blocked' }))

      const ids = async (args: string[]) =>
        (JSON.parse((await runCli(['agents', ...args, '--json'])).out) as Array<{ id: string }>).map(a => a.id).sort()

      expect(await ids(['--status', 'failed'])).toEqual(['fa-cc', 'fa-cx', 'fb-cc'])
      expect(await ids(['--provider', 'claude'])).toEqual(['fa-cc', 'fa-root', 'fb-cc'])
      expect(await ids(['--status', 'failed', '--provider', 'codex'])).toEqual(['fa-cx'])
      expect(await ids(['fb', '--provider', 'cc'])).toEqual(['fb-cc'])
      expect(await ids(['fa', '--status', 'failed', '--provider', 'claude'])).toEqual(['fa-cc'])
      expect(await ids(['fb', '--status', 'queued'])).toEqual([])

      const { out: text } = await runCli(['agents', '--status', 'blocked'])
      expect(text.split('\n')).toHaveLength(1)
      expect(text).toMatch(/^fb-cx\s+fb\s+worker\s+blocked\s+/)
    })

    it('sweeps attention before listing and names what a waiting agent needs', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const stored = { detail: 'old prompt', since: '2026-01-01T00:00:02.000Z' }
      writeRun(makeRun('at'))
      writeAgent(makeAgent('at-new', 'at', { provider: 'opencode', tmux_pane_id: '%1', task_note: 'my note' }))
      writeAgent(makeAgent('at-old', 'at', { provider: 'opencode', tmux_pane_id: '%2', attention: { reason: 'approval', ...stored } }))
      writeAgent(makeAgent('at-idle', 'at', { provider: 'opencode', tmux_pane_id: '%3' }))
      const prompt = ['Permission required', '$ rm -rf build', 'Allow once  Allow always  Reject'].join('\n')
      execFileSync.mockImplementation((_file: string, args: string[]) => {
        if (args.includes('list-panes')) return '%1\n%2\n%3\n'
        if (args.includes('capture-pane')) return args.includes('%1') ? prompt : 'idle'
        return ''
      })

      const { out } = await runCli(['agents', 'at'])
      const line = (id: string) => out.split('\n').find(text => text.startsWith(id.slice(0, 8)))
      expect(line('at-new')).toMatch(/ {2}needs approval {2}my note$/)
      // The prompt is gone from this pane, so the sweep cleared the stored state.
      expect(line('at-old')).toMatch(/agent-at-old$/)
      expect(line('at-idle')).toMatch(/agent-at-idle$/)

      const { out: json } = await runCli(['agents', 'at', '--json'])
      const agents = JSON.parse(json) as AgentRecord[]
      expect(agents.find(agent => agent.id === 'at-new')?.attention).toMatchObject({ reason: 'approval', detail: '$ rm -rf build' })
    })

    it('shows the stored attention reason of an agent whose prompt is still open', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const attention = { reason: 'approval' as const, detail: '$ rm -rf build', since: '2026-01-01T00:00:02.000Z' }
      writeRun(makeRun('as'))
      writeAgent(makeAgent('as-w', 'as', { provider: 'opencode', attention }))
      execFileSync.mockImplementation((_file: string, args: string[]) => {
        if (args.includes('list-panes')) return '%1\n'
        if (args.includes('capture-pane')) return 'Permission required\n$ rm -rf build\nAllow once  Allow always  Reject'
        return ''
      })

      const { out } = await runCli(['agents', 'as'])
      expect(out).toBe('as-w  as  worker  working  OpenCode CLI    default           agent-as-w  needs approval')
    })

    it('rejects an unknown --status or --provider', async () => {
      const badStatus = await runCli(['agents', '--status', 'stuck']).catch((err: unknown) => err)
      expect(badStatus).toBeInstanceOf(Error)
      expect((badStatus as Error).message).toBe('process.exit(1)')
      expect((badStatus as { cliErr: string }).cliErr).toContain('queued, working, done, failed, blocked')

      const badProvider = await runCli(['agents', '--provider', 'nope']).catch((err: unknown) => err)
      expect(badProvider).toBeInstanceOf(Error)
      expect((badProvider as Error).message).toBe('process.exit(1)')
      expect((badProvider as { cliErr: string }).cliErr).toContain('reevesagents providers')
    })
  })

  describe('providers models', () => {
    it('includes models in JSON and prints them with --models', async () => {
      execFileSync.mockImplementation(() => { throw new Error('which: not found') })
      const { out } = await runCli(['providers', '--json'])
      const cc = (JSON.parse(out) as Array<{ id: string; models: string[] }>).find(p => p.id === 'cc')!
      expect(Array.isArray(cc.models)).toBe(true)
      expect(cc.models.length).toBeGreaterThan(0)

      const { out: text } = await runCli(['providers', '--models'])
      expect(text).toContain('(aliases:')
      expect(text.split('\n').some(line => line.startsWith('      '))).toBe(true)
    })

    it('reports which providers honor --effort and --auth-mode', async () => {
      execFileSync.mockImplementation(() => { throw new Error('which: not found') })
      const { out } = await runCli(['providers', '--json'])
      const providers = JSON.parse(out) as Array<{ id: string; supports_effort: boolean; supports_auth_mode: boolean }>
      const byId = (id: string) => providers.find(p => p.id === id)!
      expect(byId('cc')).toMatchObject({ supports_effort: true, supports_auth_mode: true })
      expect(byId('codex')).toMatchObject({ supports_effort: true, supports_auth_mode: false })
      expect(byId('kimi')).toMatchObject({ supports_effort: false, supports_auth_mode: false })

      const { out: text } = await runCli(['providers'])
      const ccLine = text.match(/^\S+\s+cc\s.*$/m)![0]
      expect(ccLine).toMatch(/Claude Code.*\beffort\b/)
      expect(ccLine).toContain('auth-mode')
      const codexLine = text.match(/^\S+\s+codex\s.*$/m)![0]
      expect(codexLine).toMatch(/\beffort\b/)
      expect(codexLine).not.toContain('auth-mode')
      const kimiLine = text.match(/^\S+\s+kimi\s.*$/m)![0]
      expect(kimiLine).not.toMatch(/\beffort\b/)
      expect(kimiLine).not.toContain('auth-mode')
    })
  })

  describe('config', () => {
    it('shows, gets, and sets a config value', async () => {
      const { out: shown } = await runCli(['config'])
      expect(shown).toMatch(/max_agents\s+100/)

      const { out: set } = await runCli(['config', 'max_agents', '25'])
      expect(set).toMatch(/max_agents = 25/)

      const { out: got } = await runCli(['config', 'max_agents'])
      expect(got.trim()).toBe('25')
    })

    it('prints the saved value as JSON when setting with --json', async () => {
      const { out: number } = await runCli(['config', 'max_agents', '20', '--json'])
      expect(JSON.parse(number)).toBe(20)
      const { out: text } = await runCli(['config', 'language', 'tr', '--json'])
      expect(text).toBe('"tr"')
      const { out: got } = await runCli(['config', 'language', '--json'])
      expect(got).toBe(text)
    })

    it.each([
      ['max_agents', '0', 'positive integer'],
      ['bogus', '1', 'unknown config field'],
    ])('reports a rejected %s on stderr only with --json', async (key, value, message) => {
      await expect(runCli(['config', key, value, '--json'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliOut: '',
        cliErr: expect.stringContaining(message),
      })
    })

    it('sets language and rejects invalid input', async () => {
      const { out } = await runCli(['config', 'language', 'tr'])
      expect(out).toMatch(/language = tr/)
      await expect(runCli(['config', 'max_agents', '0'])).rejects.toThrow(/process\.exit/)
      await expect(runCli(['config', 'bogus', '1'])).rejects.toThrow(/process\.exit/)
    })
  })

  describe('presets', () => {
    it('shows the root and worker slots of one preset, and returns the stored object as JSON', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      const { listPresets } = await import('../src/core/store.js')
      writeRun(makeRun('show'))
      writeAgent(makeAgent('show-root', 'show', {
        role: 'root', nickname: 'lead', provider: 'cc', model: 'sonnet',
        effort: 'high', auth_mode: 'default', permissions: 'skip', working_dir: '/work/lead',
      }))
      writeAgent(makeAgent('show-worker', 'show', {
        nickname: 'review', provider: 'codex', model: 'gpt',
        effort: 'medium', auth_mode: 'api-key', permissions: 'ask', working_dir: '/work/review',
      }))
      await runCli(['save-preset', 'show', 'my-team', 'Review changes'])
      await runCli(['save-preset', 'show', 'my-team-extra'])

      const { out, err } = await runCli(['show-preset', 'my-team'])
      expect(err).toBe('')
      expect(out.split('\n')).toEqual([
        'my-team',
        'Review changes',
        'root    lead  cc  sonnet  effort high  auth default  permissions skip  cwd /work/lead',
        'worker  review  codex  gpt  effort medium  auth api-key  permissions ask  cwd /work/review',
      ])
      const { out: json } = await runCli(['show-preset', 'my-team', '--json'])
      expect(JSON.parse(json)).toEqual(listPresets().find(preset => preset.name === 'my-team'))
    })

    it('rejects an unknown preset without printing a record', async () => {
      await expect(runCli(['show-preset', 'ghost', '--json'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'preset not found: ghost',
        cliOut: '',
      })
    })

    it('saves a run as a preset, lists, starts, and deletes it', async () => {
      wireTmux()
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('pr'))
      writeAgent(makeAgent('pr-root', 'pr', { role: 'root', nickname: 'lead', provider: 'cc', task: '' }))
      writeAgent(makeAgent('pr-w', 'pr', { role: 'worker', nickname: 'hand', provider: 'codex', task: '' }))

      const { out: saved } = await runCli(['save-preset', 'pr', 'my-team'])
      expect(saved).toMatch(/saved preset my-team\s+2 agents/)

      const { out: listed } = await runCli(['presets', '--json'])
      expect((JSON.parse(listed) as Array<{ name: string }>).map(p => p.name)).toContain('my-team')

      const { out: started } = await runCli(['start-preset', 'my-team', '--cwd', '/tmp'])
      expect(started).toMatch(/started/)

      await expect(runCli(['delete-preset', 'my-team'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/without --yes/),
        cliOut: '',
      })
      const { out: deleted } = await runCli(['delete-preset', 'my-team', '--yes'])
      expect(deleted).toMatch(/deleted preset my-team/)
      const { out: empty } = await runCli(['presets'])
      expect(empty).toMatch(/no presets/)
    })

    it('rejects starting or deleting an unknown preset', async () => {
      const failure = await runCli(['start-preset', 'ghost', '--json']).then(
        () => null,
        (error: Error & { cliOut?: string, cliErr?: string }) => error,
      )
      expect(failure?.message).toMatch(/process\.exit/)
      expect(failure?.cliOut).toBe('')
      expect(failure?.cliErr).toContain('preset not found: ghost')
      await expect(runCli(['delete-preset', 'ghost', '--yes'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/preset not found/),
        cliOut: '',
      })
    })

    it('prints run and agent ids as JSON under start-preset --json', async () => {
      wireTmux()
      const { writeRun, writeAgent, readRun, listAgents } = await import('../src/core/runs.js')
      writeRun(makeRun('pr2'))
      writeAgent(makeAgent('pr2-root', 'pr2', { role: 'root', nickname: 'lead', provider: 'cc', task: '' }))
      writeAgent(makeAgent('pr2-w', 'pr2', { role: 'worker', nickname: 'hand', provider: 'codex', task: '' }))

      await runCli(['save-preset', 'pr2', 'json-team'])
      const { out } = await runCli(['start-preset', 'json-team', '--name', 'from-preset', '--cwd', '/tmp', '--json'])
      const parsed = JSON.parse(out) as {
        run: { id: string, name: string }
        agents: Array<{ id: string, nickname: string, provider: string, role: string }>
      }

      expect(parsed.run.name).toBe('from-preset')
      expect(readRun(parsed.run.id).id).toBe(parsed.run.id)
      const registered = listAgents(parsed.run.id).map(agent => agent.id).sort()
      expect(parsed.agents.map(agent => agent.id).sort()).toEqual(registered)
      expect(parsed.agents.map(agent => ({ nickname: agent.nickname, provider: agent.provider, role: agent.role }))).toEqual([
        { nickname: 'lead', provider: 'cc', role: 'root' },
        { nickname: 'hand', provider: 'codex', role: 'worker' },
      ])
    })

    it('prints the saved preset as JSON under save-preset --json matching show-preset --json', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      writeRun(makeRun('pr-json'))
      writeAgent(makeAgent('pr-json-root', 'pr-json', { role: 'root', nickname: 'lead', provider: 'cc', task: '' }))
      writeAgent(makeAgent('pr-json-w', 'pr-json', { role: 'worker', nickname: 'hand', provider: 'codex', task: '' }))

      const { out: savedJson } = await runCli(['save-preset', 'pr-json', 'json-saved', 'team', 'desc', '--json'])
      const parsedSaved = JSON.parse(savedJson)
      const { out: shownJson } = await runCli(['show-preset', 'json-saved', '--json'])
      expect(parsedSaved).toEqual(JSON.parse(shownJson))
    })
  })

  describe('reap and skills', () => {
    it('reap reports no zombies when nothing is running', async () => {
      const { out } = await runCli(['reap'])
      expect(out).toMatch(/no zombie agents/)
    })

    it('installs, lists, and removes the skill under REEVES_HOME', async () => {
      process.env.REEVES_HOME = tmpDir
      try {
        const { out: installed } = await runCli(['skills', 'install'])
        expect(installed).toMatch(/\.claude\/skills\/reevesagents\/SKILL\.md/)
        expect(installed).toMatch(/\.agents\/skills\/reevesagents\/SKILL\.md/)

        const { out: status } = await runCli(['skills'])
        expect(status).toMatch(/installed/)

        const { out: removed } = await runCli(['skills', 'remove'])
        expect(removed).toMatch(/removed/)

        const { out: after } = await runCli(['skills', 'status'])
        expect(after).toMatch(/absent/)
      } finally {
        delete process.env.REEVES_HOME
      }
    })
  })

  describe('open', () => {
    it('reports ambiguous run id when a prefix matches multiple runs', async () => {
      const { writeRun } = await import('../src/core/runs.js')
      writeRun(makeRun('aa11', { name: 'feature x' }))
      writeRun(makeRun('aa22', { name: 'feature y' }))

      await expect(runCli(['open', 'feature'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/ambiguous run id: aa11, aa22/),
        cliOut: '',
      })
      await expect(runCli(['open', 'nonexistent'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/agent not found: nonexistent/),
        cliOut: '',
      })
    })

    it('reports duplicate run names even when an agent shares the name', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      wireTmux()
      writeRun(makeRun('aa11', { name: 'feature', started_at: '2026-01-02T00:00:00.000Z' }))
      writeRun(makeRun('aa22', { name: 'feature' }))
      writeAgent(makeAgent('ag1', 'aa11', { nickname: 'feature' }))

      await expect(runCli(['open', 'feature'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/ambiguous run id: aa11, aa22/),
        cliOut: '',
      })
    })

    it('reports duplicate agent nicknames when the same prefix matches multiple runs', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      wireTmux()
      writeRun(makeRun('aa11', { name: 'feature x' }))
      writeRun(makeRun('aa22', { name: 'feature y' }))
      writeAgent(makeAgent('ag1', 'aa11', { nickname: 'feature' }))
      writeAgent(makeAgent('ag2', 'aa22', { nickname: 'feature' }))

      await expect(runCli(['open', 'feature'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/ambiguous agent id: ag1, ag2/),
        cliOut: '',
      })
    })

    it('still opens unique run, agent, and exact agent nickname over ambiguous run prefix', async () => {
      const { writeRun, writeAgent } = await import('../src/core/runs.js')
      wireTmux()
      writeRun(makeRun('aa11', { name: 'feature x' }))
      writeRun(makeRun('aa22', { name: 'feature y' }))
      writeAgent(makeAgent('ag1', 'aa11', { nickname: 'feature' }))

      await expect(runCli(['open', 'feature x'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/tmux session not found: reeves-aa11/),
        cliOut: '',
      })
      await expect(runCli(['open', 'ag1'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/tmux session not found: reeves-aa11/),
        cliOut: '',
      })
      await expect(runCli(['open', 'feature'])).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: expect.stringMatching(/tmux session not found: reeves-aa11/),
        cliOut: '',
      })
    })
  })
})

// `wait --timeout` / `wait --lines` / `peek -n` must accept only complete base-10 integers.
// `Number.parseInt` used to read the leading digits of `5m` and silently drop the rest, so a
// script that wrote `--timeout 5m` waited five seconds and exited with a clean-looking code.
describe('wait and peek option parsing', () => {
  interface RejectedWithCli { cliErr: string }
  const captures = (): number => execFileSync.mock.calls.filter(call =>
    (call as [string, string[]])[0] === 'tmux' && (call as [string, string[]])[1]?.[0] === 'capture-pane').length

  async function expectParseError(args: string[], message: string): Promise<void> {
    const before = captures()
    let caught: Error | null = null
    try {
      await runCli(args)
    } catch (error) {
      caught = error as Error
    }
    expect(caught, `expected ${args.join(' ')} to reject`).not.toBeNull()
    expect(caught!.message).toContain('process.exit(1)')
    expect((caught as unknown as RejectedWithCli).cliErr).toContain(message)
    expect(captures()).toBe(before)   // rejected before any pane work started
  }

  it('accepts whole numbers and keeps the defaults when the options are omitted', async () => {
    wireTmux()
    const { writeRun, writeAgent } = await import('../src/core/runs.js')
    writeRun(makeRun('rr'))
    writeAgent(makeAgent('rr-root', 'rr', { role: 'root', id: 'rr-root' }))

    const { out: peeked } = await runCli(['peek', 'rr-root', '-n', '5'])
    expect(peeked).toContain('ready')

    // A valid timeout parses through: the unknown agent exits with the documented `gone`
    // code, not with the option-parsing code.
    await expect(runCli(['wait', 'ghost', '--timeout', '30'])).rejects.toThrow(/process\.exit\(3\)/)
  })

  it('uses the configured peek line count unless -n overrides it', async () => {
    wireTmux()
    const tmux = execFileSync.getMockImplementation()!
    const pane = Array.from({ length: 40 }, (_, index) => `line-${index + 1}`).join('\n')
    execFileSync.mockImplementation((file: string, args: string[]) =>
      args.includes('capture-pane') ? pane : tmux(file, args))
    const { setConfigValues } = await import('../src/core/config.js')
    const { writeRun, writeAgent } = await import('../src/core/runs.js')
    setConfigValues({ peek_lines: 5 })
    writeRun(makeRun('rr'))
    writeAgent(makeAgent('rr-root', 'rr', { role: 'root' }))

    const configured = await runCli(['peek', 'rr-root'])
    expect(configured.out.trim().split('\n')).toEqual(['line-36', 'line-37', 'line-38', 'line-39', 'line-40'])
    const explicit = await runCli(['peek', 'rr-root', '-n', '2'])
    expect(explicit.out.trim().split('\n')).toEqual(['line-39', 'line-40'])
  })

  it('uses the configured peek line count for wait unless -n overrides it', async () => {
    wireTmux()
    const tmux = execFileSync.getMockImplementation()!
    const idlePane = [
      ...Array.from({ length: 30 }, (_, index) => `line-${index + 1}`),
      '› Ask Codex to do anything',
      '',
      '  GPT-6-Luna high · ~/projects/reevesagents-flow',
      '  ← for agents · ? for shortcuts',
    ].join('\n')
    execFileSync.mockImplementation((file: string, args: string[]) =>
      args.includes('capture-pane') ? idlePane : tmux(file, args))
    const { setConfigValues } = await import('../src/core/config.js')
    const { writeRun, writeAgent } = await import('../src/core/runs.js')
    setConfigValues({ peek_lines: 5 })
    writeRun(makeRun('rw'))
    writeAgent(makeAgent('rw-root', 'rw', { role: 'root', provider: 'codex' }))

    const configured = await runCli(['wait', 'rw-root'])
    expect(configured.out.split('\n')).toEqual([
      'line-30',
      '› Ask Codex to do anything',
      '',
      '  GPT-6-Luna high · ~/projects/reevesagents-flow',
      '  ← for agents · ? for shortcuts',
    ])
    const explicit = await runCli(['wait', 'rw-root', '-n', '2'])
    expect(explicit.out.split('\n')).toEqual([
      '  GPT-6-Luna high · ~/projects/reevesagents-flow',
      '  ← for agents · ? for shortcuts',
    ])
  })

  it('documents peek_lines as the default in wait --help', async () => {
    const program = await loadCli()
    const wait = program.commands.find(command => command.name() === 'wait')!
    let help = ''
    wait.configureOutput({ writeOut: text => { help += text } })
    wait.outputHelp()
    expect(help).toContain('peek_lines')
    expect(help).not.toContain('(default: "20")')
  })

  it('rejects partial numbers, fractions, negatives and junk for wait --timeout', async () => {
    await expectParseError(['wait', 'ghost', '--timeout', '5m'], '--timeout must be a whole number, got "5m"')
    await expectParseError(['wait', 'ghost', '--timeout', '300s'], '--timeout must be a whole number, got "300s"')
    await expectParseError(['wait', 'ghost', '--timeout', '1.5'], '--timeout must be a whole number, got "1.5"')
    await expectParseError(['wait', 'ghost', '--timeout', '-1'], '--timeout must be a whole number, got "-1"')
    await expectParseError(['wait', 'ghost', '--timeout', 'nope'], '--timeout must be a whole number, got "nope"')
  })

  it('rejects partial numbers, zero and junk for --lines and peek -n', async () => {
    await expectParseError(['wait', 'ghost', '--lines', '5m'], '--lines must be a whole number, got "5m"')
    await expectParseError(['wait', 'ghost', '--lines', '0'], '--lines must be at least 1, got "0"')
    await expectParseError(['peek', 'ghost', '-n', '1.5'], '--lines must be a whole number, got "1.5"')
    await expectParseError(['peek', 'ghost', '-n', '-1'], '--lines must be a whole number, got "-1"')
    await expectParseError(['peek', 'ghost', '-n', 'nope'], '--lines must be a whole number, got "nope"')
  })
})

describe('wait --run target validation', () => {
  interface RejectedWithCli { cliErr: string }
  const captures = (): number => execFileSync.mock.calls.filter(call =>
    (call as [string, string[]])[0] === 'tmux' && (call as [string, string[]])[1]?.[0] === 'capture-pane').length

  async function expectUsageError(args: string[], message: string): Promise<void> {
    const before = captures()
    let caught: Error | null = null
    try {
      await runCli(args)
    } catch (error) {
      caught = error as Error
    }
    expect(caught, `expected ${args.join(' ')} to reject`).not.toBeNull()
    expect(caught!.message).toContain('process.exit(1)')
    expect((caught as unknown as RejectedWithCli).cliErr).toContain(message)
    expect(captures()).toBe(before)   // rejected before any pane work started
  }

  it('refuses both an agent id and --run', async () => {
    await expectUsageError(['wait', 'agent-1', '--run', 'rr'], 'either an agent id or --run')
  })

  it('refuses neither an agent id nor --run', async () => {
    await expectUsageError(['wait'], 'pass an agent id or --run')
  })

  it('fails on an unknown run before any wait starts', async () => {
    await expectUsageError(['wait', '--run', 'ghost'], 'run not found: ghost')
  })
})

// `peek --compact` shapes the pane with the same compactText the MCP `read` tool uses.
describe('peek --compact', () => {
  const pane = ['╭──────╮', 'first', '', '', '', '│      │', 'second', '╰──────╯'].join('\n')

  beforeEach(async () => {
    wireTmux()
    const tmux = execFileSync.getMockImplementation()!
    execFileSync.mockImplementation((file: string, args: string[]) =>
      args.includes('capture-pane') ? pane : tmux(file, args))
    const { writeRun, writeAgent } = await import('../src/core/runs.js')
    writeRun(makeRun('rr'))
    writeAgent(makeAgent('rr-root', 'rr', { role: 'root' }))
  })

  it('drops border-only lines and repeated blanks only with the flag', async () => {
    const { out: plain } = await runCli(['peek', 'rr-root'])
    expect(plain).toBe(pane)

    const { out: compact } = await runCli(['peek', 'rr-root', '--compact'])
    expect(compact).toBe('first\n\nsecond')
  })

  it('applies the same shaping to --json lines', async () => {
    const { out: plain } = await runCli(['peek', 'rr-root', '--json'])
    expect(JSON.parse(plain).lines).toEqual(pane.split('\n'))

    const { out: compact } = await runCli(['peek', 'rr-root', '--compact', '--json'])
    expect(JSON.parse(compact)).toEqual({ agent_id: 'rr-root', lines: ['first', '', 'second'] })
  })

  it('exits 1 with the same stderr error in text and --json modes when the pane cannot be read', async () => {
    const { writeAgent } = await import('../src/core/runs.js')
    writeAgent(makeAgent('rr-dead', 'rr', { role: 'worker', tmux_pane_id: '%99' }))

    for (const args of [
      ['peek', 'rr-dead'],
      ['peek', 'rr-dead', '--json'],
      ['peek', 'rr-dead', '--json', '--compact'],
    ]) {
      await expect(runCli(args)).rejects.toMatchObject({
        message: 'process.exit(1)',
        cliErr: 'no output for agent rr-dead',
        cliOut: '',
      })
    }
  })

  it('still returns empty lines array in --compact --json mode for a readable border-only pane', async () => {
    const tmux = execFileSync.getMockImplementation()!
    execFileSync.mockImplementation((file: string, args: string[]) => (
      tmuxCmdName([file, args]) === 'capture-pane' ? '╭──────╮\n╰──────╯' : tmux(file, args)
    ))

    const { out } = await runCli(['peek', 'rr-root', '--compact', '--json'])
    expect(JSON.parse(out)).toEqual({ agent_id: 'rr-root', lines: [] })
  })
})

describe('CLI entry routing', () => {
  it.each(['help', 'doctor', '--version', '-h', '-V', 'definitely-not-a-command', ''])('routes %j to Commander', async firstArg => {
    const { isSubcommandInvocation } = await import('../src/surfaces/cli/index.js')
    expect(isSubcommandInvocation(firstArg)).toBe(true)
  })

  it('launches the TUI when no argument is supplied', async () => {
    const { isSubcommandInvocation } = await import('../src/surfaces/cli/index.js')
    expect(isSubcommandInvocation(undefined)).toBe(false)
  })

  it.each([
    ['help', 'commander.help'],
    ['-h', 'commander.helpDisplayed'],
  ])('prints usage text for %s', async (arg, code) => {
    const program = await loadCli()
    const lines: string[] = []
    program.configureOutput({ writeOut: (text: string) => lines.push(text) })
    await expect(program.parseAsync([arg], { from: 'user' })).rejects.toMatchObject({ code })
    const out = lines.join('')
    expect(out).toContain('Usage: reevesagents')
    expect(out).toContain('help [command]')
    expect(out).toContain('doctor')
  })

  it('prints the version for -V', async () => {
    const program = await loadCli()
    const lines: string[] = []
    program.configureOutput({ writeOut: (text: string) => lines.push(text) })
    await expect(program.parseAsync(['-V'], { from: 'user' })).rejects.toMatchObject({ code: 'commander.version', exitCode: 0 })
    expect(lines.join('')).toBe(`${program.version()}\n`)
  })

  it('reports an unknown command and exits with code 1', async () => {
    const program = await loadCli()
    const errors: string[] = []
    program.configureOutput({ writeErr: (text: string) => errors.push(text) })
    await expect(program.parseAsync(['definitely-not-a-command'], { from: 'user' })).rejects.toMatchObject({
      code: 'commander.unknownCommand',
      exitCode: 1,
    })
    expect(errors.join('')).toContain("error: unknown command 'definitely-not-a-command'")
  })
})

describe('wait --json failure reasons (issue #592)', () => {
  async function seedAgent(id: string, overrides: Partial<AgentRecord> = {}) {
    wireTmux()
    const { writeRun, writeAgent } = await import('../src/core/runs.js')
    writeRun(makeRun('rr'))
    writeAgent(makeAgent(id, 'rr', overrides))
  }

  async function failedJson(args: string[]) {
    let caught: (Error & { cliOut?: string, cliErr?: string }) | null = null
    try {
      await runCli(args)
    } catch (error) {
      caught = error as Error & { cliOut?: string, cliErr?: string }
    }
    expect(caught, `expected ${args.join(' ')} to exit non-zero`).not.toBeNull()
    return { error: caught!, json: JSON.parse(caught!.cliOut ?? '') as Record<string, unknown> }
  }

  it('includes the core reason for a gone agent and exits 3', async () => {
    const { error, json } = await failedJson(['wait', 'ghost', '--json', '--timeout', '5'])
    expect(error.message).toContain('process.exit(3)')
    expect(json).toMatchObject({ state: 'gone', lines: [] })
    expect(json.reason).toBe(error.cliErr)
    expect(String(json.reason)).toContain('ghost')
  })

  it('includes the core reason for a provider with no detector and exits 2', async () => {
    await seedAgent('rr-qwen', { provider: 'qwen' })
    const { waitForAgentIdle } = await import('../src/core/runtime.js')
    const core = waitForAgentIdle('rr-qwen', { timeoutSeconds: 5 })
    expect(core.state).toBe('no_detector')
    const { error, json } = await failedJson(['wait', 'rr-qwen', '--json', '--timeout', '5'])
    expect(error.message).toContain('process.exit(2)')
    expect(json.state).toBe('no_detector')
    expect(json.reason).toBe(core.reason)
  })

  it('includes the timeout explanation and the last captured lines and exits 1', async () => {
    await seedAgent('rr-codex', { provider: 'codex' })
    const tmux = execFileSync.getMockImplementation()!
    const busy = ['  ◦ Working (8s • esc to interrupt)', '', '› Ask Codex to do anything'].join('\n')
    execFileSync.mockImplementation((file: string, args: string[]) =>
      args.includes('capture-pane') ? busy : tmux(file, args))
    const { error, json } = await failedJson(['wait', 'rr-codex', '--json', '--timeout', '1'])
    expect(error.message).toContain('process.exit(1)')
    expect(json.state).toBe('timeout')
    expect(json.reason).toBe('timed out after 1s waiting for rr-codex to go idle')
    expect(json.reason).toBe(error.cliErr)
    expect((json.lines as string[]).some((l) => l.includes('Working (8s'))).toBe(true)
  })

  it('keeps the idle JSON shape without a reason field', async () => {
    await seedAgent('rr-codex', { provider: 'codex' })
    const tmux = execFileSync.getMockImplementation()!
    const idle = ['› Ask Codex to do anything', '', '  GPT-6-Luna high · ~/projects/reevesagents-flow'].join('\n')
    execFileSync.mockImplementation((file: string, args: string[]) =>
      args.includes('capture-pane') ? idle : tmux(file, args))
    const { out } = await runCli(['wait', 'rr-codex', '--json', '--timeout', '5'])
    const json = JSON.parse(out) as Record<string, unknown>
    expect(json.state).toBe('idle')
    expect(Object.keys(json).sort()).toEqual(['agent_id', 'lines', 'state'])
  })

  it('leaves text output unchanged for a gone agent', async () => {
    let caught: (Error & { cliOut?: string, cliErr?: string }) | null = null
    try {
      await runCli(['wait', 'ghost', '--timeout', '5'])
    } catch (error) {
      caught = error as Error & { cliOut?: string, cliErr?: string }
    }
    expect(caught!.message).toContain('process.exit(3)')
    expect(caught!.cliOut).toBe('')
    expect(caught!.cliErr).toContain('ghost')
  })
})
