import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { execTmux } from './tmux.js'
import type { AgentRecord } from './types.js'

export type HistoryTerminal = Pick<AgentRecord, 'id' | 'nickname' | 'tmux_session' | 'tmux_window_id' | 'tmux_pane_id' | 'pane_pid' | 'terminal_identity'>

// Bind the original server and pane to the process birth time. PID or pane ID alone can be recycled.
export function terminalIdentity(agent: HistoryTerminal, tmux = execTmux, started = processStart): string | undefined {
  const { tmux_session: session, tmux_window_id: window, tmux_pane_id: pane, pane_pid: pid } = agent
  if (!pid || !session || !/^@\d+$/.test(window) || !/^%\d+$/.test(pane)) return
  try {
    const format = '#{session_name} #{window_id} #{pane_id} #{pane_pid} #{pane_dead} #{window_panes} #{session_id} #{pid} #{socket_path}'
    const rows = tmux(['list-panes', '-s', '-t', '=' + session, '-F', format]).trimEnd().split('\n')
    const prefix = [session, window, pane, pid, 0, 1, ''].join(' ')
    const row = rows.find(line => line.startsWith(prefix))
    if (!row || !/^\$\d+ \d+ .+/.test(row.slice(prefix.length))) return
    const birth = started(pid)
    if (birth) return createHash('sha256').update(JSON.stringify([row, birth])).digest('hex')
  } catch { /* A missing server or process is never a match. */ }
}

function processStart(pid: number): string {
  return execFileSync('ps', ['-p', String(pid), '-o', 'lstart='], {
    encoding: 'utf8', timeout: 1000, env: { ...process.env, LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
}

export function archivedTarget(agent: HistoryTerminal, identify = terminalIdentity) {
  if (!agent.terminal_identity) throw new Error('No saved terminal identity for this agent.')
  if (identify(agent) !== agent.terminal_identity) throw new Error('The original tmux session, single pane or process is missing or changed.')
  return { session: agent.tmux_session, windowId: agent.tmux_window_id, nickname: agent.nickname }
}
