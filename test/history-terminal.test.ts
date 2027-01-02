import { execFileSync } from 'node:child_process'
import { expect, it, vi } from 'vitest'
import { archivedTarget, processStart, terminalIdentity } from '../src/core/history-terminal.js'

const agent = { id: 'a', nickname: 'test', tmux_session: 'test', tmux_window_id: '@0', tmux_pane_id: '%0', pane_pid: 123 }

it('requires the same server, session, single live pane and process birth time', () => {
  const row = 'test @0 %0 123 0 1 $0 321 /tmp/socket'
  const identity = (line: string, birth = 'now') => terminalIdentity(agent, () => line, () => birth)
  const saved = { ...agent, terminal_identity: identity(row) }
  expect(saved.terminal_identity).toBeTruthy()
  expect(() => archivedTarget(agent)).toThrow(/No saved/)
  for (const part of row.split(' ')) {
    expect(() => archivedTarget(saved, () => identity(row.replace(part, 'other')))).toThrow()
  }
  expect(() => archivedTarget(saved, () => identity(row, 'later'))).toThrow()
})

it('uses a PowerShell process birth probe on win32 and rejects a changed or missing process', () => {
  const winmuxRow = 'test @0 %0 123 0 1 $0 321 \\\\.\\pipe\\reeves-winmux-0123456789ab\r\n'
  const run = vi.fn(() => '2026-12-31T01:55:12.3456789Z\r\n')
  const probe = (pid: number) => processStart(pid, 'win32', run)
  const identify = () => terminalIdentity(agent, () => winmuxRow, probe)

  const saved = { ...agent, terminal_identity: identify() }
  expect(saved.terminal_identity).toBeTruthy()
  expect(run).toHaveBeenCalledWith(
    'powershell.exe',
    expect.arrayContaining(['-NoProfile', '-Command', expect.stringContaining('123')]),
    expect.objectContaining({ encoding: 'utf8', windowsHide: true }),
  )
  expect(archivedTarget(saved, identify)).toEqual({ session: 'test', windowId: '@0', nickname: 'test' })

  run.mockReturnValue('2026-12-31T02:00:00.0000000Z\r\n')
  expect(() => archivedTarget(saved, identify)).toThrow(/missing or changed/)

  run.mockImplementation(() => { throw new Error('process exited') })
  expect(() => archivedTarget(saved, identify)).toThrow(/missing or changed/)

  run.mockClear()
  expect(processStart(0, 'win32', run)).toBe('')
  expect(processStart(-1, 'win32', run)).toBe('')
  expect(run).not.toHaveBeenCalled()
})

it.skipIf(process.platform === 'win32' || !process.env.TEST_HISTORY_TMUX)('rejects a respawn in the same pane', () => {
  const tmux = (args: string[]) => execFileSync('tmux', ['-L', 'history-' + process.pid, ...args], { encoding: 'utf8', env: { ...process.env, TMUX_TMPDIR: '/tmp' }, })
  const pid = Number(tmux(['new-session', '-ds', 'test', '-P', '-F', '#{pane_pid}', 'sleep 60']))
  try {
    const live = { ...agent, pane_pid: pid }
    const read = () => terminalIdentity(live, tmux)
    const saved = { ...live, terminal_identity: read() }
    expect(archivedTarget(saved, read).session).toBe('test')
    tmux(['respawn-pane', '-k', '-t', '%0', 'sleep 60'])
    expect(() => archivedTarget(saved, read)).toThrow()
  } finally { tmux(['kill-server']) }
})
