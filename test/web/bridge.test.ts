import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { terminalIdentity } from '../../src/core/history-terminal.js'
import { archiveAndRemoveRun, listRuns, listRunHistory, writeRun, writeAgent } from '../../src/core/runs.js'
import { WebSocket } from 'ws'
import pty from '@lydell/node-pty'
import * as tmux from '../../src/core/tmux.js'
import { multiplexerText } from '../../src/utils/display.js'
import { attachTerminalBridge, resolveTerminalTarget, parseClientFrame } from '../../src/surfaces/webui/bridge.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'

let tmpDir: string

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'reeves-web-bridge-'))
  process.env.REEVES_REGISTRY = tmpDir
})

afterEach(() => {
  delete process.env.REEVES_REGISTRY
  rmSync(tmpDir, { recursive: true, force: true })
})

function makeRun(id: string): RunRecord {
  return {
    id,
    name: `run-${id}`,
    status: 'running',
    tmux_session: `reeves_${id}`,
    reeves_window_id: '@0',
    reeves_pane_id: '%0',
    root_agent_id: `${id}-root`,
    working_dir: '/tmp/work',
    preset_name: null,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
}

function makeAgent(id: string, runId: string, overrides: Partial<AgentRecord> = {}): AgentRecord {
  return {
    id,
    run_id: runId,
    nickname: id,
    provider: 'cc',
    model: '',
    role: 'worker',
    working_dir: '/tmp/work',
    task: '',
    task_status: 'queued',
    task_note: '',
    tmux_session: `reeves_${runId}`,
    tmux_window_id: '@1',
    tmux_pane_id: '%1',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: 0,
    started_at: '2026-01-01T00:00:01.000Z',
    ended_at: null,
    ...overrides,
  }
}

describe('resolveTerminalTarget', () => {
  it.skipIf(process.platform === 'win32')('rechecks archived identity at open without restoring the run', () => {
    writeRun(makeRun('r1'))
    const agent = makeAgent('worker', 'r1', { pane_pid: process.pid })
    const row = `reeves_r1 @1 %1 ${process.pid} 0 1 $0 123 /tmp/tmux`
    const probe = vi.spyOn(tmux, 'execTmux').mockReturnValue(row)
    try {
      writeAgent({ ...agent, terminal_identity: terminalIdentity(agent) })
      archiveAndRemoveRun('r1', 'stale')
      expect(resolveTerminalTarget('history:r1:worker').windowId).toBe('@1')
      probe.mockReturnValue(row.replace('$0', '$1'))
      expect(() => resolveTerminalTarget('history:r1:worker')).toThrow(/missing or changed/)
      expect(listRuns()).toHaveLength(0)
      expect(listRunHistory()).toHaveLength(1)
    } finally { probe.mockRestore() }
  })

  it('resolves a live windowed agent to its tmux target', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('worker', 'r1', { nickname: 'planner' }))

    expect(resolveTerminalTarget('worker')).toEqual({
      session: 'reeves_r1',
      windowId: '@1',
      nickname: 'planner',
    })
  })

  it('throws when the id is empty', () => {
    expect(() => resolveTerminalTarget('')).toThrow('missing agent id')
  })

  it('throws when the agent does not exist', () => {
    writeRun(makeRun('r1'))
    expect(() => resolveTerminalTarget('ghost')).toThrow('Agent not found')
  })

  it('throws when the agent has ended', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('gone', 'r1', { ended_at: '2026-01-01T01:00:00.000Z' }))
    expect(() => resolveTerminalTarget('gone')).toThrow('agent has ended')
  })

  it('throws when the agent is headless', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('caller', 'r1', { headless: true, tmux_window_id: '' }))
    expect(() => resolveTerminalTarget('caller')).toThrow(multiplexerText('agent has no tmux window'))
    expect(() => resolveTerminalTarget('caller', 'win32')).toThrow('agent has no winmux window')
    expect(() => resolveTerminalTarget('caller', 'linux')).toThrow('agent has no tmux window')
  })

  it('throws when the agent has no tmux window', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('nowin', 'r1', { tmux_window_id: '' }))
    expect(() => resolveTerminalTarget('nowin')).toThrow(multiplexerText('agent has no tmux window'))
    expect(() => resolveTerminalTarget('nowin', 'win32')).toThrow('agent has no winmux window')
    expect(() => resolveTerminalTarget('nowin', 'linux')).toThrow('agent has no tmux window')
  })

})

vi.mock('@lydell/node-pty', () => ({
  default: { spawn: vi.fn(() => ({ onData: vi.fn(), onExit: vi.fn(), kill: vi.fn() })) },
}))

describe('terminal viewer', () => {
  beforeEach(() => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('worker', 'r1'))
    vi.spyOn(tmux, 'tmuxAvailable').mockReturnValue(true)
    vi.spyOn(tmux, 'targetExists').mockReturnValue(true)
    vi.spyOn(tmux, 'viewerSessionName').mockReturnValue('viewer')
    vi.spyOn(tmux, 'killSession').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  async function connect(): Promise<void> {
    const server = createServer()
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('expected a TCP port')
    const bridge = attachTerminalBridge(server, () => address.port)
    const host = `127.0.0.1:${address.port}`
    const client = new WebSocket(`ws://${host}/term?id=worker`, { origin: `http://${host}` })
    try {
      await once(client, 'open')
    } finally {
      client.terminate()
      await bridge.close()
      server.close()
    }
  }

  it.skipIf(process.platform === 'win32')('pins the PTY to the socket returned by viewer creation', async () => {
    const exec = vi.spyOn(tmux, 'execTmux').mockReturnValueOnce('/tmp/named socket\n').mockReturnValue('')
    await connect()
    expect(exec).toHaveBeenCalledWith(['new-session', '-d', '-s', 'viewer', '-t', '=reeves_r1', '-P', '-F', '#{socket_path}'])
    expect(vi.mocked(pty.spawn).mock.calls[0][1]).toEqual(['-S', '/tmp/named socket', 'attach-session', '-t', 'viewer'])
  })

  it('cleans up the grouped viewer if window selection fails before attach', async () => {
    vi.spyOn(tmux, 'execTmux').mockReturnValueOnce('/tmp/aux\n').mockImplementation(() => { throw new Error('window gone') })
    await connect()
    expect(vi.mocked(pty.spawn).mock.calls).toHaveLength(0)
    expect(tmux.killSession).toHaveBeenCalledWith('viewer')
  })

  it('leaves an existing session alone when creation fails', async () => {
    vi.spyOn(tmux, 'execTmux').mockImplementation(() => { throw new Error('duplicate session') })
    await connect()
    expect(vi.mocked(pty.spawn).mock.calls).toHaveLength(0)
    expect(tmux.killSession).not.toHaveBeenCalled()
  })

  async function connectForError(id: string, platform: typeof process.platform): Promise<string> {
    const server = createServer()
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('expected a TCP port')
    const bridge = attachTerminalBridge(server, () => address.port, { platform })
    const host = `127.0.0.1:${address.port}`
    const client = new WebSocket(`ws://${host}/term?id=${encodeURIComponent(id)}`, { origin: `http://${host}` })
    try {
      const [raw] = await once(client, 'message')
      const frame = JSON.parse(String(raw)) as { t: string; m: string }
      expect(frame.t).toBe('e')
      return frame.m
    } finally {
      client.terminate()
      await bridge.close()
      server.close()
    }
  }

  it.each([
    ['win32', 'winmux'],
    ['linux', 'tmux'],
  ] as const)('reports unavailable multiplexer and missing window with %s wording', async (platform, mux) => {
    writeAgent(makeAgent('nowin', 'r1', { tmux_window_id: '' }))
    expect(await connectForError('nowin', platform)).toBe(`agent has no ${mux} window`)

    vi.mocked(tmux.tmuxAvailable).mockReturnValueOnce(false)
    expect(await connectForError('worker', platform)).toBe(`${mux} is not available on this host`)

    vi.mocked(tmux.targetExists).mockReturnValueOnce(false)
    expect(await connectForError('worker', platform)).toBe(`agent window no longer exists (${mux} server may have restarted)`)

    vi.spyOn(tmux, 'execTmux').mockImplementationOnce(() => { throw new Error('attach failed') })
    expect(await connectForError('worker', platform)).toBe(`could not open a ${mux} view for this agent`)
  })
})

describe('parseClientFrame', () => {
  it('parses an input frame', () => {
    expect(parseClientFrame('{"t":"i","d":"ls\\n"}')).toEqual({ t: 'i', d: 'ls\n' })
  })

  it('parses a resize frame', () => {
    expect(parseClientFrame('{"t":"r","c":120,"r":40}')).toEqual({ t: 'r', c: 120, r: 40 })
  })

  it('parses from a Buffer payload', () => {
    expect(parseClientFrame(Buffer.from('{"t":"i","d":"x"}', 'utf8'))).toEqual({ t: 'i', d: 'x' })
  })

  it('rejects malformed JSON', () => {
    expect(parseClientFrame('{not json')).toBeNull()
  })

  it('rejects an unknown frame type', () => {
    expect(parseClientFrame('{"t":"z","d":"x"}')).toBeNull()
  })

  it('rejects an input frame without a string payload', () => {
    expect(parseClientFrame('{"t":"i","d":5}')).toBeNull()
  })

  it('rejects a resize frame with non-numeric dimensions', () => {
    expect(parseClientFrame('{"t":"r","c":"80","r":24}')).toBeNull()
  })

  it('rejects a non-object payload', () => {
    expect(parseClientFrame('42')).toBeNull()
  })
})
