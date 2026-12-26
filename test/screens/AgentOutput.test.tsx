// Tests for AgentOutput screen: output peek display, refresh, actions.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { writeFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'
import { render } from 'ink-testing-library'
import { Router, RouterContext } from '../../src/surfaces/tui/router.js'
import { AgentOutput } from '../../src/surfaces/tui/screens/run/AgentOutput.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import { LanguageProvider } from '../../src/surfaces/tui/contexts/LanguageContext.js'
import { translatePhrase } from '../../src/i18n/catalog.js'
import * as runsState from '../../src/core/runs.js'
import * as runtime from '../../src/core/runtime.js'
import type { RunRecord, AgentRecord } from '../../src/core/types.js'
import type { RouterContextValue } from '../../src/surfaces/tui/types.js'

const waitForInput = () => vi.advanceTimersByTimeAsync(75)

const viewport = vi.hoisted(() => ({ current: { columns: 100, rows: 24 } }))

vi.mock('ink', async () => {
  const actual = await vi.importActual<typeof import('ink')>('ink')
  return { ...actual, useWindowSize: () => viewport.current }
})

vi.mock('../../src/core/runs.js', async () => {
  const actual = await vi.importActual('../../src/core/runs.js')
  return {
    ...actual,
    readRun: vi.fn(() => ({
      id: 'run-1',
      name: 'test-run',
      status: 'running',
      tmux_session: 'reeves-123',
      reeves_window_id: '0',
      reeves_pane_id: '0',
      root_agent_id: 'agent-1',
      working_dir: '/tmp/test',
      preset_name: null,
      started_at: '2026-05-22T10:00:00Z',
      ended_at: null,
    } as RunRecord)),
    findAgent: vi.fn(() => ({
      id: 'agent-1',
      run_id: 'run-1',
      nickname: 'root',
      provider: 'cc',
      model: 'claude-3-5-sonnet',
      role: 'root',
      working_dir: '/tmp/test',
      task: 'test task',
      task_status: 'working',
      task_note: 'in progress',
      tmux_session: 'reeves-123',
      tmux_window_id: '1',
      tmux_pane_id: '0',
      rc_enabled: false,
      permissions: 'ask',
      inbox: [],
      last_seen: Date.now(),
      started_at: '2026-05-22T10:00:00Z',
      ended_at: null,
    } as AgentRecord)),
  }
})

vi.mock('../../src/core/runtime.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runtime.js')>('../../src/core/runtime.js')
  return {
    ...actual,
    openRunTabs: vi.fn(),
    openAgent: vi.fn(),
    peekAgent: vi.fn(() => 'line 1\nline 2\nline 3\nsample output'),
    killAgent: vi.fn(),
  }
})

describe('AgentOutput screen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.REEVES_RUN_ID = 'run-1'
    vi.useFakeTimers()
  })

  afterEach(() => {
    delete process.env.REEVES_RUN_ID
    vi.useRealTimers()
  })

  it('shows agent not found message when findAgent throws', () => {
    vi.mocked(runsState.findAgent).mockImplementation(() => {
      throw new Error('not found')
    })

    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentOutput" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('Agent not found')
    unmount()
  })

  it('shows agent not found when readRun throws', () => {
    vi.mocked(runsState.readRun).mockImplementation(() => {
      throw new Error('not found')
    })

    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentOutput" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('Agent not found')
    unmount()
  })

  it('includes Back action in error state', () => {
    vi.mocked(runsState.findAgent).mockImplementation(() => {
      throw new Error('not found')
    })

    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentOutput" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('Back')
    unmount()
  })

  it('renders breadcrumb structure', () => {
    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentOutput" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('ReevesAgents')
    expect(frame).toContain('Runs')
    unmount()
  })

  it('renders the Frame component', () => {
    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentOutput" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toBeTruthy()
    expect(frame.length > 0).toBe(true)
    unmount()
  })

  describe('paging', () => {
    const DOWN = '\u001B[B'
    const RIGHT = '\u001B[C'
    const LEFT = '\u001B[D'
    // A 100x24 terminal shows seven output lines, so this makes four pages.
    const fourPages = Array.from({ length: 28 }, (_, idx) => `line ${idx + 1}`).join('\n')

    function openAgentOutput(firstPeek: string) {
      vi.mocked(runsState.findAgent).mockReturnValue({
        id: 'agent-1', run_id: 'run-1', nickname: 'root', provider: 'cc', model: 'claude-3-5-sonnet',
        tmux_window_id: '1', ended_at: null,
      } as AgentRecord)
      vi.mocked(runsState.readRun).mockReturnValue({ id: 'run-1', name: 'test-run' } as RunRecord)
      vi.mocked(runtime.peekAgent).mockReturnValue(firstPeek)
      const router = { screen: 'AgentOutput', selectedAgentId: 'agent-1' } as RouterContextValue
      const { stdin, lastFrame, unmount } = render(
        <RouterContext.Provider value={router}>
          <ToastProvider>
            <AgentOutput />
          </ToastProvider>
        </RouterContext.Provider>,
      )
      return {
        unmount,
        frame: () => lastFrame() ?? '',
        press: async (...keys: string[]) => {
          for (const key of keys) {
            stdin.write(key)
            await waitForInput()
          }
        },
      }
    }

    afterEach(() => {
      viewport.current = { columns: 100, rows: 24 }
    })

    it('moves one page per key press from the focused footer', async () => {
      const { frame, press, unmount } = openAgentOutput(fourPages)

      await press(LEFT)
      expect(frame()).toContain('output page 3 of 4 · ← → turn page')
      await press(LEFT)
      expect(frame()).toContain('output page 2 of 4 · ← → turn page')
      await press(RIGHT)
      expect(frame()).toContain('output page 3 of 4 · ← → turn page')
      unmount()
    })

    it('moves one page per key press when the footer appears after the screen opened', async () => {
      const { frame, press, unmount } = openAgentOutput('line 1')
      expect(frame()).not.toContain('page 1 of')

      vi.mocked(runtime.peekAgent).mockReturnValue(fourPages)
      await vi.advanceTimersByTimeAsync(5000)
      await vi.waitFor(() => expect(frame()).toContain('output page 4 of 4 · ← → turn page'))

      await press(LEFT)
      expect(frame()).toContain('output page 3 of 4 · ← → turn page')
      await press(LEFT)
      expect(frame()).toContain('output page 2 of 4 · ← → turn page')
      await press(RIGHT)
      expect(frame()).toContain('output page 3 of 4 · ← → turn page')
      unmount()
    })

    it('moves one page per key press from an action row', async () => {
      const { frame, press, unmount } = openAgentOutput(fourPages)

      await press(DOWN)
      expect(frame()).toMatch(/❯.*Refresh Now/)
      await press(LEFT)
      expect(frame()).toContain('page 3 of 4')
      await press(DOWN, LEFT)
      expect(frame()).toContain('page 2 of 4')
      await press(DOWN, RIGHT)
      expect(frame()).toContain('page 3 of 4')
      unmount()
    })

    it('moves one page per key press in the compact layout, which has no footer', async () => {
      viewport.current = { columns: 100, rows: 16 }
      const { frame, press, unmount } = openAgentOutput(fourPages)

      expect(frame()).toContain('26-28/28')
      await press(LEFT)
      expect(frame()).toContain('25-27/28')
      await press(LEFT)
      expect(frame()).toContain('22-24/28')
      await press(RIGHT)
      expect(frame()).toContain('25-27/28')
      unmount()
    })
  })

  it('does not open an ended agent', async () => {
    const endedAgent: AgentRecord = {
      id: 'agent-1',
      run_id: 'run-1',
      nickname: 'root',
      provider: 'cc',
      model: 'claude-3-5-sonnet',
      role: 'root',
      working_dir: '/tmp/test',
      task: 'test task',
      task_status: 'done',
      task_note: '',
      tmux_session: 'reeves-123',
      tmux_window_id: '1',
      tmux_pane_id: '0',
      rc_enabled: false,
      permissions: 'ask',
      inbox: [],
      last_seen: Date.now(),
      started_at: '2026-05-22T10:00:00Z',
      ended_at: '2026-05-22T10:10:00Z',
    }
    vi.mocked(runsState.findAgent).mockReturnValue(endedAgent)
    vi.mocked(runsState.readRun).mockReturnValue({
      id: 'run-1',
      name: 'test-run',
      status: 'running',
      tmux_session: 'reeves-123',
      reeves_window_id: '0',
      reeves_pane_id: '0',
      root_agent_id: 'agent-1',
      working_dir: '/tmp/test',
      preset_name: null,
      started_at: '2026-05-22T10:00:00Z',
      ended_at: null,
    } as RunRecord)
    const router: RouterContextValue = {
      screen: 'AgentOutput',
      push: vi.fn(),
      pop: vi.fn(),
      forward: vi.fn(),
      replace: vi.fn(),
      resetStack: vi.fn(),
      selectedRunId: 'run-1',
      setSelectedRunId: vi.fn(),
      selectedAgentId: 'agent-1',
      setSelectedAgentId: vi.fn(),
      selectedCheckName: null,
      setSelectedCheckName: vi.fn(),
      selectedWorkerIdx: null,
      setSelectedWorkerIdx: vi.fn(),
      canBack: true,
      canForward: false,
    }

    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentOutput />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    stdin.write('\u001B[B')
    await waitForInput()
    expect(lastFrame() ?? '').toContain('agent has ended')
    stdin.write('\r')
    await waitForInput()

    expect(runtime.openAgent).not.toHaveBeenCalled()
    unmount()
  })

  it.each(['de', 'es'] as const)('shows the fixed hints in %s', async language => {
    writeFileSync(process.env.REEVES_CONFIG!, JSON.stringify({ version: 2, global: { language } }))
    vi.mocked(runtime.peekAgent).mockReturnValue('sample output')
    const live = {
      id: 'agent-1', run_id: 'run-1', nickname: 'root', provider: 'cc', model: 'claude-3-5-sonnet', role: 'root',
      working_dir: '/tmp/test', task: 'test task', task_status: 'working', task_note: '',
      tmux_session: 'reeves-123', tmux_window_id: '1', tmux_pane_id: '0', ended_at: null,
    } as unknown as AgentRecord
    vi.mocked(runsState.readRun).mockReturnValue({ id: 'run-1', name: 'test-run' } as RunRecord)
    const router = { screen: 'AgentOutput', selectedAgentId: 'agent-1' } as RouterContextValue
    // Every frame while the cursor moves down the rows, so each status-line hint is seen too.
    const walk = async (agent: AgentRecord): Promise<string> => {
      vi.mocked(runsState.findAgent).mockReturnValue(agent)
      const { stdin, lastFrame, unmount } = render(
        <LanguageProvider>
          <RouterContext.Provider value={router}>
            <ToastProvider>
              <AgentOutput />
            </ToastProvider>
          </RouterContext.Provider>
        </LanguageProvider>,
      )
      const frames = [lastFrame() ?? '']
      for (let step = 0; step < 2; step++) {
        stdin.write('\u001B[B')
        await waitForInput()
        frames.push(lastFrame() ?? '')
      }
      unmount()
      return frames.join('\n')
    }

    const expectTranslated = (shown: string, hints: string[]): void => {
      for (const hint of hints) {
        expect(shown).not.toContain(hint)
        expect(shown).toContain(translatePhrase(language, hint))
      }
    }
    const shown = await walk(live)
    expectTranslated(shown, ['fetch output now', 'switch tmux to this agent window', 'return to agent detail'])
    // Provider output is runtime text and stays as it is.
    expect(shown).toContain('sample output')
    expectTranslated(await walk({ ...live, ended_at: '2026-05-22T10:10:00Z' }), ['agent has ended'])
    expectTranslated(await walk({ ...live, tmux_window_id: null } as unknown as AgentRecord), ['no tmux window'])
  })
})

describe('AgentOutput live refresh', () => {
  const baseRun: RunRecord = {
    id: 'run-1',
    name: 'test-run',
    status: 'running',
    tmux_session: 'reeves-123',
    reeves_window_id: '0',
    reeves_pane_id: '0',
    root_agent_id: 'agent-1',
    working_dir: '/tmp/test',
    preset_name: null,
    started_at: '2026-05-22T10:00:00Z',
    ended_at: null,
  }

  const baseAgent: AgentRecord = {
    id: 'agent-1',
    run_id: 'run-1',
    nickname: 'root',
    provider: 'cc',
    model: 'claude-3-5-sonnet',
    role: 'root',
    working_dir: '/tmp/test',
    task: 'test task',
    task_status: 'working',
    task_note: 'in progress',
    tmux_session: 'reeves-123',
    tmux_window_id: '1',
    tmux_pane_id: '0',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: 1000,
    started_at: '2026-05-22T10:00:00Z',
    ended_at: null,
  }

  const multiPageOutput = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n')

  function makeRouter(selectedAgentId: string | null = 'agent-1'): RouterContextValue {
    return {
      screen: 'AgentOutput',
      push: vi.fn(),
      pop: vi.fn(),
      forward: vi.fn(),
      replace: vi.fn(),
      resetStack: vi.fn(),
      selectedRunId: 'run-1',
      setSelectedRunId: vi.fn(),
      selectedAgentId,
      setSelectedAgentId: vi.fn(),
      selectedCheckName: null,
      setSelectedCheckName: vi.fn(),
      selectedWorkerIdx: null,
      setSelectedWorkerIdx: vi.fn(),
      canBack: true,
      canForward: false,
    }
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.mocked(runsState.findAgent).mockReturnValue(baseAgent)
    vi.mocked(runsState.readRun).mockReturnValue(baseRun)
    vi.mocked(runtime.peekAgent).mockReturnValue(multiPageOutput)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('refreshes ended state on interval, disables Open Agent, preserves page and row selection, and cleans up on unmount', async () => {
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentOutput />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    // Move off the latest page to page 1, then move selection to Open Agent (index 2: pagination, Refresh Now, Open Agent).
    stdin.write('\u001B[D')
    await waitForInput()
    stdin.write('\u001B[B')
    await waitForInput()
    stdin.write('\u001B[B')
    await waitForInput()

    const beforeFrame = stripVTControlCharacters(lastFrame() ?? '')
    expect(beforeFrame).toContain('page 5 of 6')
    expect(beforeFrame).toContain('switch tmux to this agent window')

    vi.mocked(runsState.findAgent).mockReturnValue({
      ...baseAgent,
      task_status: 'done',
      task_note: 'finished',
      ended_at: '2026-05-22T10:10:00Z',
    })

    const findCallsAfterMount = vi.mocked(runsState.findAgent).mock.calls.length
    await vi.advanceTimersByTimeAsync(4774)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findCallsAfterMount)

    await vi.advanceTimersByTimeAsync(1)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findCallsAfterMount + 1)
    await vi.advanceTimersByTimeAsync(75)

    const afterFrame = stripVTControlCharacters(lastFrame() ?? '')
    expect(afterFrame).toContain('agent has ended')
    expect(afterFrame).toContain('page 5 of 6')

    // Confirm Open Agent stayed selected and pressing enter does not invoke openAgent.
    stdin.write('\r')
    await waitForInput()
    expect(runtime.openAgent).not.toHaveBeenCalled()

    const findBeforeUnmount = vi.mocked(runsState.findAgent).mock.calls.length
    const runBeforeUnmount = vi.mocked(runsState.readRun).mock.calls.length
    const peekBeforeUnmount = vi.mocked(runtime.peekAgent).mock.calls.length
    unmount()

    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findBeforeUnmount)
    expect(vi.mocked(runsState.readRun).mock.calls.length).toBe(runBeforeUnmount)
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(peekBeforeUnmount)
  })

  it('switches to Agent not found with a working Back action and stops peeking when removed on refresh', async () => {
    vi.mocked(runtime.peekAgent).mockReturnValue('sample output')
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentOutput />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    expect(lastFrame() ?? '').toContain('sample output')

    vi.mocked(runsState.findAgent).mockImplementation(() => {
      throw new Error('not found')
    })
    const peekCallsBefore = vi.mocked(runtime.peekAgent).mock.calls.length

    await vi.advanceTimersByTimeAsync(5000)
    const frame = stripVTControlCharacters(lastFrame() ?? '')
    expect(frame).toContain('Agent not found.')
    const backLine = frame.split('\n').find(line => line.includes('Back')) ?? ''
    expect(backLine).toContain('❯')
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(peekCallsBefore)

    stdin.write('\r')
    await waitForInput()
    expect(router.pop).toHaveBeenCalledTimes(1)

    const findBeforeUnmount = vi.mocked(runsState.findAgent).mock.calls.length
    unmount()
    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findBeforeUnmount)
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(peekCallsBefore)
  })

  it('switches to Agent not found and stops peeking when readRun throws on refresh', async () => {
    vi.mocked(runtime.peekAgent).mockReturnValue('sample output')
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentOutput />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    vi.mocked(runsState.readRun).mockImplementation(() => {
      throw new Error('run missing')
    })
    const peekCallsBefore = vi.mocked(runtime.peekAgent).mock.calls.length

    await vi.advanceTimersByTimeAsync(5000)
    expect(lastFrame() ?? '').toContain('Agent not found.')
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(peekCallsBefore)

    stdin.write('\r')
    await waitForInput()
    expect(router.pop).toHaveBeenCalledTimes(1)

    const runBeforeUnmount = vi.mocked(runsState.readRun).mock.calls.length
    unmount()
    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.readRun).mock.calls.length).toBe(runBeforeUnmount)
  })

  it('does not poll when selectedAgentId is null', async () => {
    const router = makeRouter(null)
    const { lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentOutput />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    expect(lastFrame() ?? '').toContain('Agent not found.')
    await vi.advanceTimersByTimeAsync(15000)
    expect(runsState.findAgent).not.toHaveBeenCalled()
    expect(runtime.peekAgent).not.toHaveBeenCalled()
    unmount()
  })
})
