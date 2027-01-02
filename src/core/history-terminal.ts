import { createHash } from 'node:crypto'
import { execFileSync, type ExecFileSyncOptionsWithStringEncoding } from 'node:child_process'
import { execTmux } from './tmux.js'
import type { HistoryTerminal } from './types.js'

type ProcessProbeRunner = (
  _file: string,
  _args: readonly string[],
  _options: ExecFileSyncOptionsWithStringEncoding,
) => string

// Bind the original server and pane to the process birth time. PID or pane ID alone can be recycled.
export function terminalIdentity(agent: HistoryTerminal, tmux = execTmux, started = processStart): string | undefined {
  const { tmux_session: session, tmux_window_id: window, tmux_pane_id: pane, pane_pid: pid } = agent
  if (!pid || !session || !/^@\d+$/.test(window) || !/^%\d+$/.test(pane)) return
  try {
    const format = '#{session_name} #{window_id} #{pane_id} #{pane_pid} #{pane_dead} #{window_panes} #{session_id} #{pid} #{socket_path}'
    const rows = tmux(['list-panes', '-s', '-t', '=' + session, '-F', format]).trimEnd().split(/\r?\n/)
    const prefix = [session, window, pane, pid, 0, 1, ''].join(' ')
    const row = rows.find(line => line.startsWith(prefix))
    if (!row || !/^\$\d+ \d+ .+/.test(row.slice(prefix.length))) return
    const birth = started(pid)
    if (birth) return createHash('sha256').update(JSON.stringify([row, birth])).digest('hex')
  } catch { /* A missing server or process is never a match. */ }
}

export function processStart(
  pid: number,
  platform = process.platform,
  run: ProcessProbeRunner = execFileSync,
): string {
  if (!Number.isInteger(pid) || pid <= 0) return ''
  if (platform === 'win32') {
    return run('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `(Get-Process -Id ${pid} -ErrorAction Stop).StartTime.ToUniversalTime().ToString('o')`,
    ], {
      encoding: 'utf8',
      timeout: 5000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  }
  return run('ps', ['-p', String(pid), '-o', 'lstart='], {
    encoding: 'utf8', timeout: 1000, env: { ...process.env, LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
}

export function archivedTarget(agent: HistoryTerminal, identify = terminalIdentity) {
  if (!agent.terminal_identity) throw new Error('No saved terminal identity for this agent.')
  if (identify(agent) !== agent.terminal_identity) throw new Error('The original tmux session, single pane or process is missing or changed.')
  return { session: agent.tmux_session, windowId: agent.tmux_window_id, nickname: agent.nickname }
}
