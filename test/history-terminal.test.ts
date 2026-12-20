import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'
import { archivedTarget, terminalIdentity } from '../src/core/history-terminal.js'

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
