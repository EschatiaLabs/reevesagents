// Pure unit tests for src/core/winmux.ts — runnable on every platform.
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  attachResizeListener,
  bindAttachSocketCleanup,
  detachAttachClient,
  expandFormat,
  formatWindowList,
  isStreamingCommand,
  linkWindowInState,
  nextWindowIndex,
  parseArgs,
  paneCommandName,
  pasteBufferData,
  resolveHome,
  resolveTarget,
  translateKeys,
  winmuxPipeName,
  winmuxStatePath,
  type AttachClientEntry,
  type AttachSocketLike,
  type WMSession,
} from '../src/core/winmux.js'

function state(...groups: WMSession[][]): { sessions: WMSession[] } {
  return { sessions: groups.flat() }
}

function mkSession(world: { id?: string; name: string; windows?: Partial<WMSession['windows'][number]>[]; current?: string; group?: string; created?: number; attached?: number }): WMSession {
  const windows = (world.windows ?? [{}]).map((w, i) => ({
    id: w.id ?? `@${i}`,
    name: w.name ?? `w${i}`,
    index: w.index ?? i,
    paneId: w.paneId ?? `@${i}`,
  }))
  return {
    id: world.id ?? '$0',
    name: world.name,
    createdSec: world.created ?? 1,
    group: world.group ?? '',
    windows,
    currentWindowId: world.current ?? windows[0].id,
    attached: world.attached ?? 0,
  }
}

describe('parseArgs', () => {
  it('separates booleans, values and positional args', () => {
    const p = parseArgs(['new-window', '-dP', '-F', '#{window_id}', '-t', 'run:', '-n', 'claude', 'echo hi'])
    expect(p.error).toBeUndefined()
    expect(p.bools.has('d')).toBe(true)
    expect(p.bools.has('P')).toBe(true)
    expect(p.strs.F).toBe('#{window_id}')
    expect(p.strs.t).toBe('run:')
    expect(p.strs.n).toBe('claude')
    expect(p.rest).toEqual(['echo hi'])
  })

  it('accepts inline binds', () => {
    const p = parseArgs(['capture-pane', '-p', '-S-80', '--x', '-e'])
    expect(p.error).toBeUndefined()
    expect(p.strs.S).toBe('-80')
    expect(p.bools.has('p')).toBe(true)
  })

  it('accepts paste-buffer -p as used by pasteTextToPane', () => {
    const p = parseArgs(['paste-buffer', '-p', '-b', 'b1', '-t', '%1'])
    expect(p.error).toBeUndefined()
    expect(p.bools.has('p')).toBe(true)
    expect(p.strs).toEqual({ b: 'b1', t: '%1' })
  })

  it('rejects unknown flags', () => {
    const p = parseArgs(['new-session', '-z'])
    expect(p.error).toBe('unknown flag -z for new-session')
  })
})

describe('pasteBufferData', () => {
  it('normalizes newlines and sends plain text without bracketed paste', () => {
    expect(pasteBufferData('one\ntwo\r\nthree', false)).toBe('one\rtwo\rthree')
  })

  it('wraps the text when -p and the pane enabled bracketed paste', () => {
    expect(pasteBufferData('one\ntwo', true)).toBe('\x1b[200~one\rtwo\x1b[201~')
  })

  it('sends nothing for an empty buffer', () => {
    expect(pasteBufferData('', false)).toBe('')
    expect(pasteBufferData('', true)).toBe('')
  })
})

describe('targets', () => {
  const s1 = mkSession({ name: 'run', windows: [{ id: '@0', name: 'reeves', paneId: '%0' }, { id: '@1', name: 'claude', index: 1, paneId: '%1' }], current: '@1' })
  const s2 = mkSession({ name: 'reeves', windows: [{ id: '@2', name: 'w0', paneId: '%2' }], group: 'run' })
  const st = state([s1, s2])

  it('resolves session by exact name, = mark is cosmetic here', () => {
    expect(resolveTarget(st, 'run', {}, 'session').session?.name).toBe('run')
    expect(resolveTarget(st, '=run', {}, 'session').session?.name).toBe('run')
    const miss = resolveTarget(st, 'nope', {}, 'session')
    expect(miss.error).toBe(`can't find session: nope`)
  })

  it('resolves current window of a session, index, name and id forms', () => {
    expect(resolveTarget(st, 'run:', {}, 'window').window?.id).toBe('@1')
    expect(resolveTarget(st, 'run:0', {}, 'window').window?.id).toBe('@0')
    expect(resolveTarget(st, 'run:claude', {}, 'window').window?.id).toBe('@1')
    expect(resolveTarget(st, '@0', {}, 'window').window?.id).toBe('@0')
    expect(resolveTarget(st, '%1', {}, 'window').window?.id).toBe('@1')
    expect(resolveTarget(st, 'run:99', {}, 'window').error).toBe("can't find window: run:99")
  })

  it('a pane id means its window', () => {
    expect(resolveTarget(st, '%2', {}, 'window').window?.id).toBe('@2')
  })

  it('resolves panes and defaults to env pane, then the newest session', () => {
    const pane = resolveTarget(st, '%0', {}, 'pane')
    expect(pane.paneId).toBe('%0')
    const byEnv = resolveTarget(st, undefined, { envPaneId: '%0' }, 'session')
    expect(byEnv.session?.name).toBe('run')
    const newest = resolveTarget(st, undefined, {}, 'window')
    expect(newest.session?.name).toBe('reeves')
    expect(newest.window?.id).toBe('@2')
  })
})

describe('formats', () => {
  const s1 = mkSession({ name: 'run', windows: [{ id: '@5', name: 'claude', index: 3, paneId: '%7' }], group: 'anchor', created: 42, attached: 1 })
  const ctx = {
    session_id: '$2',
    session_name: s1.name,
    session_attached: s1.attached,
    session_group: s1.group,
    session_group_list: 'anchor,run',
    session_created: s1.createdSec,
    window_id: '@5',
    window_name: 'claude',
    window_index: 3,
    window_panes: 1,
    pane_id: '%7',
    pane_pid: 1234,
    pane_dead: 0,
    pane_current_command: 'node',
    pid: 9876,
    socket_path: '\\\\.\\pipe\\reeves-winmux-0123456789ab',
  }
  it('expands #{...} and short forms, unknown vars to empty', () => {
    expect(expandFormat('#{session_name}:#{window_index}', ctx)).toBe('run:3')
    expect(expandFormat('#{window_id} #{pane_id} #{pane_pid}', ctx)).toBe('@5 %7 1234')
    expect(expandFormat('#S:#I #W #D #{nope}', ctx)).toBe('run:3 claude %7 ')
    expect(expandFormat('#{session_group_list}', ctx)).toBe('anchor,run')
  })
  it('expands the history-terminal identity format tokens', () => {
    const fmt = '#{session_name} #{window_id} #{pane_id} #{pane_pid} #{pane_dead} #{window_panes} #{session_id} #{pid} #{socket_path}'
    expect(expandFormat(fmt, ctx)).toBe('run @5 %7 1234 0 1 $2 9876 \\\\.\\pipe\\reeves-winmux-0123456789ab')
  })
})

describe('window list', () => {
  const s = mkSession({
    name: 'run',
    windows: [{ id: '@1', name: 'claude', index: 1 }, { id: '@0', name: 'reeves', index: 0 }],
    current: '@1',
  })

  it('lists windows by index and marks the current one', () => {
    expect(formatWindowList(s, 80)).toBe('[run] 0:reeves 1:claude*')
  })

  it('moves the mark when the current window changes', () => {
    expect(formatWindowList({ ...s, currentWindowId: '@0' }, 80)).toBe('[run] 0:reeves* 1:claude')
  })

  it('cuts the text to the terminal width', () => {
    expect(formatWindowList(s, 12)).toBe('[run] 0:reev')
    expect(formatWindowList(s, 0)).toBe('')
  })
})

describe('keys', () => {
  it('translates names, C-chars, and passes other tokens literally', () => {
    expect(translateKeys(['Enter'], false)).toBe('\r')
    expect(translateKeys(['C-c'], false)).toBe('\x03')
    expect(translateKeys(['echo hi', 'Enter'], false)).toBe('echo hi\r')
    expect(translateKeys(['abcd'], false)).toBe('abcd')
    expect(translateKeys(['a', 'Enter'], true)).toBe('aEnter')
  })
})

describe('resolveHome', () => {
  // same state-root rule as runs.ts stateRoot(); an empty value must fall back
  it('uses REEVES_REGISTRY, falls back to ~/.reeves when unset or empty', () => {
    expect(resolveHome({ REEVES_REGISTRY: 'C:\\r' }, 'C:\\h')).toBe('C:\\r')
    expect(resolveHome({}, 'C:\\h')).toBe(join('C:\\h', '.reeves'))
    expect(resolveHome({ REEVES_REGISTRY: '' }, 'C:\\h')).toBe(join('C:\\h', '.reeves'))
    expect(resolveHome({ REEVES_REGISTRY: '   ' }, 'C:\\h')).toBe('   ')
  })
})

describe('misc', () => {
  it('window indices and command names', () => {
    expect(nextWindowIndex([{ id: '@0', name: 'a', index: 0, paneId: '%0' }])).toBe(1)
    expect(nextWindowIndex([])).toBe(0)
    expect(paneCommandName(null)).toBe('cmd')
    expect(paneCommandName('node C:/x/echo.mjs')).toBe('node')
    expect(paneCommandName('"C:\\Program Files\\foo.exe" args')).toBe('foo')
    expect(paneCommandName('cmd.exe')).toBe('cmd')
  })
  it('streaming commands and path derivation', () => {
    expect(isStreamingCommand('attach')).toBe(true)
    expect(isStreamingCommand('new-window')).toBe(false)
    expect(winmuxStatePath('C:\\tmp')).toContain('winmux.json')
    expect(winmuxPipeName('C:\\tmp')).toMatch(/^\\\\\.\\pipe\\reeves-winmux-[0-9a-f]{12}$/)
    expect(winmuxPipeName('C:\\tmp')).not.toBe(winmuxPipeName('C:\\other'))
  })
})

describe('attachResizeListener', () => {
  it('sends initial and subsequent resize frames when stdout is a TTY and detaches cleanly', () => {
    const writes: string[] = []
    const socket = { destroyed: false, write: (chunk: string) => writes.push(chunk) }
    const emitter = new EventEmitter()
    const stdout = Object.assign(emitter, { isTTY: true, columns: 100, rows: 30 })

    const detach = attachResizeListener(socket, stdout)
    expect(writes).toEqual([JSON.stringify({ t: 'r', cols: 100, rows: 30 }) + '\n'])

    stdout.columns = 140
    stdout.rows = 45
    stdout.emit('resize')
    expect(writes).toEqual([
      JSON.stringify({ t: 'r', cols: 100, rows: 30 }) + '\n',
      JSON.stringify({ t: 'r', cols: 140, rows: 45 }) + '\n',
    ])

    detach()
    stdout.columns = 80
    stdout.rows = 24
    stdout.emit('resize')
    expect(writes).toHaveLength(2)
  })

  it('does not send frames or register a listener when stdout is not a TTY', () => {
    const writes: string[] = []
    const socket = { destroyed: false, write: (chunk: string) => writes.push(chunk) }
    const emitter = new EventEmitter()
    const stdout = Object.assign(emitter, { isTTY: false, columns: 100, rows: 30 })

    const detach = attachResizeListener(socket, stdout)
    expect(emitter.listenerCount('resize')).toBe(0)
    stdout.emit('resize')
    expect(writes).toEqual([])
    detach()
  })

  it('reserves the status row in every resize frame', () => {
    const writes: string[] = []
    const socket = { destroyed: false, write: (chunk: string) => writes.push(chunk) }
    const emitter = new EventEmitter()
    const stdout = Object.assign(emitter, { isTTY: true, columns: 100, rows: 30 })

    const detach = attachResizeListener(socket, stdout, 1)
    stdout.rows = 45
    stdout.emit('resize')

    expect(writes).toEqual([
      JSON.stringify({ t: 'r', cols: 100, rows: 29 }) + '\n',
      JSON.stringify({ t: 'r', cols: 100, rows: 44 }) + '\n',
    ])
    detach()
  })
})

describe('attach lifecycle cleanup', () => {
  class FakeSocket extends EventEmitter implements AttachSocketLike {
    destroyed = false
    destroy(): this {
      this.destroyed = true
      return this
    }
  }

  it('removes the client and decrements session.attached on clean end/close', () => {
    const s = mkSession({ name: 'run', attached: 1 })
    const sock = new FakeSocket()
    let clients: AttachClientEntry<FakeSocket>[] = [{ socket: sock, session: 'run' }]
    bindAttachSocketCleanup(sock, () => {
      clients = detachAttachClient(clients, [s], sock)
    })

    sock.emit('end')
    sock.emit('close')

    expect(clients).toHaveLength(0)
    expect(s.attached).toBe(0)
    expect(sock.destroyed).toBe(true)
  })

  it('does not decrement twice or below zero on error followed by close', () => {
    const s = mkSession({ name: 'run', attached: 1 })
    const sock = new FakeSocket()
    let clients: AttachClientEntry<FakeSocket>[] = [{ socket: sock, session: 'run' }]
    bindAttachSocketCleanup(sock, () => {
      clients = detachAttachClient(clients, [s], sock)
    })

    sock.emit('error', new Error('reset'))
    sock.emit('close')
    sock.emit('end')

    expect(clients).toHaveLength(0)
    expect(s.attached).toBe(0)
  })

  it('keeps explicit detach idempotent when socket close fires afterward', () => {
    const s = mkSession({ name: 'run', attached: 2 })
    const sock1 = new FakeSocket()
    const sock2 = new FakeSocket()
    let clients: AttachClientEntry<FakeSocket>[] = [
      { socket: sock1, session: 'run' },
      { socket: sock2, session: 'run' },
    ]
    const detach = (sock: FakeSocket): void => {
      clients = detachAttachClient(clients, [s], sock)
    }
    bindAttachSocketCleanup(sock1, () => detach(sock1))
    bindAttachSocketCleanup(sock2, () => detach(sock2))

    // Explicit detach of sock1 followed by its close event
    detach(sock1)
    sock1.emit('close')
    expect(s.attached).toBe(1)
    expect(clients).toHaveLength(1)

    // Clean close of sock2
    sock2.emit('close')
    expect(s.attached).toBe(0)
    expect(clients).toHaveLength(0)
  })
})

describe('linkWindowInState', () => {
  it('places a linked window from a nonzero source index at target index 0 and reports the orphaned pane', () => {
    const src = mkSession({
      name: 'anchor',
      windows: [{ id: '@5', name: 'lead', index: 3, paneId: '%5' }],
    })
    const leader = mkSession({
      name: 'run',
      windows: [
        { id: '@0', name: 'placeholder', index: 0, paneId: '%0' },
        { id: '@1', name: 'worker', index: 1, paneId: '%1' },
      ],
      current: '@0',
    })
    const viewer = mkSession({
      name: 'viewer',
      group: 'run',
      windows: [
        { id: '@0', name: 'placeholder', index: 0, paneId: '%0' },
        { id: '@1', name: 'worker', index: 1, paneId: '%1' },
      ],
      current: '@0',
    })
    const sessions = [src, leader, viewer]

    const denied = linkWindowInState(sessions, src.windows[0]!, leader, 0, false, 'run:0')
    expect(denied.error).toBe('create window failed: run:0')
    expect(denied.orphanedPaneId).toBeNull()

    const res = linkWindowInState(sessions, src.windows[0]!, leader, 0, true, 'run:0')
    expect(res.error).toBeUndefined()
    expect(res.orphanedPaneId).toBe('%0')
    expect(leader.windows).toEqual([
      { id: '@5', name: 'lead', index: 0, paneId: '%5' },
      { id: '@1', name: 'worker', index: 1, paneId: '%1' },
    ])
    expect(viewer.windows).toEqual(leader.windows)
    expect(src.windows[0]!.index).toBe(3)
  })

  it('does not report a replaced pane as orphaned when another session still references it', () => {
    const src = mkSession({
      name: 'anchor',
      windows: [{ id: '@5', name: 'lead', index: 2, paneId: '%5' }],
    })
    const shared = mkSession({
      name: 'other',
      windows: [{ id: '@9', name: 'kept', index: 0, paneId: '%0' }],
    })
    const dst = mkSession({
      name: 'run',
      windows: [{ id: '@0', name: 'placeholder', index: 0, paneId: '%0' }],
      current: '@0',
    })
    const sessions = [src, shared, dst]

    const res = linkWindowInState(sessions, src.windows[0]!, dst, 0, true, 'run:0')
    expect(res.error).toBeUndefined()
    expect(res.orphanedPaneId).toBeNull()
    expect(dst.windows).toEqual([{ id: '@5', name: 'lead', index: 0, paneId: '%5' }])
    expect(dst.currentWindowId).toBe('@5')
  })

  it('keeps grouped follower and leader in the same sorted order when linking via a follower', () => {
    const src = mkSession({
      name: 'anchor',
      windows: [{ id: '@7', name: 'extra', index: 4, paneId: '%7' }],
    })
    const leader = mkSession({
      name: 'run',
      windows: [{ id: '@2', name: 'two', index: 2, paneId: '%2' }],
    })
    const follower = mkSession({
      name: 'viewer',
      group: 'run',
      windows: [{ id: '@2', name: 'two', index: 2, paneId: '%2' }],
    })

    const res = linkWindowInState([src, leader, follower], src.windows[0]!, follower, 0, true, 'viewer:0')
    expect(res.error).toBeUndefined()
    expect(res.orphanedPaneId).toBeNull()
    expect(leader.windows.map(w => [w.index, w.id])).toEqual([[0, '@7'], [2, '@2']])
    expect(follower.windows.map(w => [w.index, w.id])).toEqual([[0, '@7'], [2, '@2']])
  })

  it('does not orphan the pane when replacing a window with another window backed by the same pane', () => {
    const src = mkSession({
      name: 'run',
      windows: [
        { id: '@0', name: 'old', index: 0, paneId: '%0' },
        { id: '@1', name: 'same-pane', index: 2, paneId: '%0' },
      ],
    })

    const res = linkWindowInState([src], src.windows[1]!, src, 0, true, 'run:0')
    expect(res.error).toBeUndefined()
    expect(res.orphanedPaneId).toBeNull()
    expect(src.windows).toEqual([
      { id: '@1', name: 'same-pane', index: 0, paneId: '%0' },
      { id: '@1', name: 'same-pane', index: 2, paneId: '%0' },
    ])
  })
})
