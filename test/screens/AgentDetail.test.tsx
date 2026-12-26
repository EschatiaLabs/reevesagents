// Tests for AgentDetail screen: metadata display, sub-page links, actions.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { stripVTControlCharacters } from 'node:util'
import { writeFileSync } from 'node:fs'
import { render } from 'ink-testing-library'
import { Router, RouterContext } from '../../src/surfaces/tui/router.js'
import { AgentDetail } from '../../src/surfaces/tui/screens/run/AgentDetail.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import { LanguageProvider } from '../../src/surfaces/tui/contexts/LanguageContext.js'
import { translatePhrase } from '../../src/i18n/catalog.js'
import * as runsState from '../../src/core/runs.js'
import * as runtime from '../../src/core/runtime.js'
import type { RunRecord, AgentRecord } from '../../src/core/types.js'
import type { RouterContextValue } from '../../src/surfaces/tui/types.js'

const waitForInput = () => new Promise(resolve => setTimeout(resolve, 75))

vi.mock('../../src/core/runs.js', async () => {
  const actual = await vi.importActual('../../src/core/runs.js')
  const mockAgent: AgentRecord = {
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
  }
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
    findAgent: vi.fn(() => mockAgent),
    listAgents: vi.fn(() => [mockAgent]),
  }
})

vi.mock('../../src/core/runtime.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runtime.js')>('../../src/core/runtime.js')
  return {
    ...actual,
    openRunTabs: vi.fn(),
    openAgent: vi.fn(),
    peekAgent: vi.fn(() => 'sample output'),
    killAgent: vi.fn(),
  }
})

describe('AgentDetail screen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.REEVES_RUN_ID = 'run-1'
  })

  afterEach(() => {
    delete process.env.REEVES_RUN_ID
  })

  it('shows agent not found message when findAgent throws', () => {
    vi.mocked(runsState.findAgent).mockImplementation(() => {
      throw new Error('not found')
    })

    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentDetail" />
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
      <Router initialScreen="AgentDetail" />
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
      <Router initialScreen="AgentDetail" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('Back')
    unmount()
  })

  it('renders breadcrumb structure', () => {
    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentDetail" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toContain('ReevesAgents')
    expect(frame).toContain('Runs')
    unmount()
  })

  it('renders the Frame component', () => {
    const { lastFrame, unmount } = render(
      <Router initialScreen="AgentDetail" />
    )
    const frame = lastFrame() ?? ''

    expect(frame).toBeTruthy()
    expect(frame.length > 0).toBe(true)
    unmount()
  })

  it('adds effort and auth mode to the summary only when they are not default', () => {
    // No effort or auth_mode, like records written before those fields existed.
    const base: AgentRecord = {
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
    }
    // Earlier tests leave readRun throwing, so give it a record again.
    vi.mocked(runsState.readRun).mockReturnValue({ id: 'run-1', name: 'test-run' } as RunRecord)
    vi.mocked(runsState.listAgents).mockReturnValue([base])
    const summary = (agent: AgentRecord): string => {
      vi.mocked(runsState.findAgent).mockReturnValue(agent)
      const router = { screen: 'AgentDetail', selectedAgentId: 'agent-1' } as RouterContextValue
      const { lastFrame, unmount } = render(
        <RouterContext.Provider value={router}>
          <ToastProvider>
            <AgentDetail />
          </ToastProvider>
        </RouterContext.Provider>,
      )
      const line = (lastFrame() ?? '').split('\n').find(item => item.includes('workdir ')) ?? ''
      unmount()
      return stripVTControlCharacters(line).replace(/^[\s│]+|[\s│]+$/g, '')
    }

    expect(summary(base)).toBe('note in progress · workdir /tmp/test')
    expect(summary({ ...base, effort: 'default', auth_mode: 'default' }))
      .toBe('note in progress · workdir /tmp/test')
    expect(summary({ ...base, effort: 'high', auth_mode: 'api-key' }))
      .toBe('effort high · api-key · note in progress · workdir /tmp/test')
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
    vi.mocked(runsState.listAgents).mockReturnValue([endedAgent])
    const router: RouterContextValue = {
      screen: 'AgentDetail',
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
          <AgentDetail />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    stdin.write('\u001B[B')
    await waitForInput()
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
    const live = {
      id: 'agent-1', run_id: 'run-1', nickname: 'root', provider: 'cc', model: 'claude-3-5-sonnet', role: 'root',
      working_dir: '/tmp/test', task: 'test task', task_status: 'working', task_note: '',
      tmux_session: 'reeves-123', tmux_window_id: '1', tmux_pane_id: '0', ended_at: null,
    } as unknown as AgentRecord
    vi.mocked(runsState.readRun).mockReturnValue({ id: 'run-1', name: 'test-run' } as RunRecord)
    const router = { screen: 'AgentDetail', selectedAgentId: 'agent-1' } as RouterContextValue
    // Every frame while the cursor moves down the rows, so each status-line hint is seen too.
    const walk = async (agent: AgentRecord): Promise<string> => {
      vi.mocked(runsState.findAgent).mockReturnValue(agent)
      vi.mocked(runsState.listAgents).mockReturnValue([agent])
      const { stdin, lastFrame, unmount } = render(
        <LanguageProvider>
          <RouterContext.Provider value={router}>
            <ToastProvider>
              <AgentDetail />
            </ToastProvider>
          </RouterContext.Provider>
        </LanguageProvider>,
      )
      const frames = [lastFrame() ?? '']
      for (let step = 0; step < 4; step++) {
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
    expectTranslated(await walk(live), [
      'view recent output', 'view initial prompt and status', 'switch to this agent window',
      'live peek of the tmux pane', 'switch tmux to this agent window', 'stop this agent', 'return to agents list',
    ])
    expectTranslated(await walk({ ...live, ended_at: '2026-05-22T10:10:00Z' }), ['agent has ended', 'delete stopped agent'])
    expectTranslated(await walk({ ...live, tmux_window_id: null } as unknown as AgentRecord), ['no tmux window'])
  })
})

describe('AgentDetail live refresh', () => {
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
    task_note: 'initial note',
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

  function makeRouter(selectedAgentId: string | null = 'agent-1'): RouterContextValue {
    return {
      screen: 'AgentDetail',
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
    vi.mocked(runsState.listAgents).mockReturnValue([baseAgent])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('refreshes status, note, and ended state while preserving Open Agent selection and cleaning up on unmount', async () => {
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentDetail />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    stdin.write('\u001B[B')
    await vi.advanceTimersByTimeAsync(75)
    stdin.write('\u001B[B')
    await vi.advanceTimersByTimeAsync(75)
    expect(lastFrame() ?? '').toContain('initial note')
    expect(lastFrame() ?? '').toContain('Stop Agent')

    const endedAgent: AgentRecord = {
      ...baseAgent,
      task_status: 'done',
      task_note: 'finished note',
      ended_at: '2026-05-22T10:10:00Z',
    }
    vi.mocked(runsState.findAgent).mockReturnValue(endedAgent)
    vi.mocked(runsState.listAgents).mockReturnValue([endedAgent])

    const callsAfterMount = vi.mocked(runsState.findAgent).mock.calls.length
    await vi.advanceTimersByTimeAsync(4849)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(callsAfterMount)
    expect(lastFrame() ?? '').toContain('initial note')

    await vi.advanceTimersByTimeAsync(1)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(callsAfterMount + 1)
    await vi.advanceTimersByTimeAsync(75)

    const updated = lastFrame() ?? ''
    expect(updated).toContain('done')
    expect(updated).toContain('finished note')
    expect(updated).toContain('agent has ended')
    expect(updated).toContain('Delete Agent')
    expect(updated).not.toContain('Stop Agent')

    stdin.write('\r')
    await vi.advanceTimersByTimeAsync(75)
    expect(runtime.openAgent).not.toHaveBeenCalled()

    const findCallsBeforeUnmount = vi.mocked(runsState.findAgent).mock.calls.length
    const runCallsBeforeUnmount = vi.mocked(runsState.readRun).mock.calls.length
    unmount()

    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findCallsBeforeUnmount)
    expect(vi.mocked(runsState.readRun).mock.calls.length).toBe(runCallsBeforeUnmount)
  })

  it('switches to Agent not found with a focused working Back action when removed on refresh', async () => {
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentDetail />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    // Move off index 0 before the agent is removed.
    stdin.write('\u001B[B')
    await vi.advanceTimersByTimeAsync(75)
    stdin.write('\u001B[B')
    await vi.advanceTimersByTimeAsync(75)

    vi.mocked(runsState.findAgent).mockImplementation(() => {
      throw new Error('not found')
    })

    await vi.advanceTimersByTimeAsync(5000)
    await vi.advanceTimersByTimeAsync(75)
    const frame = stripVTControlCharacters(lastFrame() ?? '')
    expect(frame).toContain('Agent not found.')
    const backLine = frame.split('\n').find(line => line.includes('Back')) ?? ''
    expect(backLine).toContain('❯')

    stdin.write('\r')
    await vi.advanceTimersByTimeAsync(75)
    expect(router.pop).toHaveBeenCalledTimes(1)

    const findCallsBeforeUnmount = vi.mocked(runsState.findAgent).mock.calls.length
    unmount()
    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.findAgent).mock.calls.length).toBe(findCallsBeforeUnmount)
  })

  it('switches to Agent not found with a working Back action when readRun throws on refresh', async () => {
    const router = makeRouter()
    const { stdin, lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentDetail />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    vi.mocked(runsState.readRun).mockImplementation(() => {
      throw new Error('run missing')
    })

    await vi.advanceTimersByTimeAsync(5000)
    expect(lastFrame() ?? '').toContain('Agent not found.')

    stdin.write('\r')
    await vi.advanceTimersByTimeAsync(75)
    expect(router.pop).toHaveBeenCalledTimes(1)

    const runCallsBeforeUnmount = vi.mocked(runsState.readRun).mock.calls.length
    unmount()
    await vi.advanceTimersByTimeAsync(15000)
    expect(vi.mocked(runsState.readRun).mock.calls.length).toBe(runCallsBeforeUnmount)
  })

  it('does not poll when selectedAgentId is null', async () => {
    const router = makeRouter(null)
    const { lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <ToastProvider>
          <AgentDetail />
        </ToastProvider>
      </RouterContext.Provider>,
    )

    expect(lastFrame() ?? '').toContain('Agent not found.')
    await vi.advanceTimersByTimeAsync(15000)
    expect(runsState.findAgent).not.toHaveBeenCalled()
    unmount()
  })
})
