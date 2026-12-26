import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { RouterContext } from '../../src/surfaces/tui/router.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import { AgentOutput } from '../../src/surfaces/tui/screens/run/AgentOutput.js'
import { RunOutput } from '../../src/surfaces/tui/screens/run/RunOutput.js'
import { defaultConfig } from '../../src/core/config.js'
import * as runtime from '../../src/core/runtime.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'
import type { RouterContextValue } from '../../src/surfaces/tui/types.js'

const PEEK_INTERVAL_MS = 1250

const run: RunRecord = {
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

const agent: AgentRecord = {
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
  last_seen: 1,
  started_at: '2026-05-22T10:00:00Z',
  ended_at: null,
}

vi.mock('../../src/core/runs.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runs.js')>('../../src/core/runs.js')
  return {
    ...actual,
    readRun: vi.fn(() => run),
    findAgent: vi.fn(() => agent),
    listAgents: vi.fn(() => [agent]),
  }
})

vi.mock('../../src/core/runtime.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runtime.js')>('../../src/core/runtime.js')
  return {
    ...actual,
    openRunTabs: vi.fn(),
    openAgent: vi.fn(),
    peekAgent: vi.fn(() => 'line 1'),
    killAgent: vi.fn(),
  }
})

function router(screen: 'AgentOutput' | 'RunOutput'): RouterContextValue {
  return {
    screen,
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
}

describe('output screens follow peek_interval_ms', () => {
  let root: string
  let savedConfig: string | undefined

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    root = mkdtempSync(join(tmpdir(), 'reeves-peek-'))
    savedConfig = process.env.REEVES_CONFIG
    process.env.REEVES_CONFIG = join(root, 'config.json')
    const cfg = defaultConfig()
    cfg.global.peek_interval_ms = PEEK_INTERVAL_MS
    writeFileSync(process.env.REEVES_CONFIG, JSON.stringify(cfg))
  })

  afterEach(() => {
    vi.useRealTimers()
    if (savedConfig === undefined) delete process.env.REEVES_CONFIG
    else process.env.REEVES_CONFIG = savedConfig
    rmSync(root, { recursive: true, force: true })
  })

  async function expectPollAfterConfiguredInterval(screen: 'AgentOutput' | 'RunOutput'): Promise<void> {
    const node = screen === 'AgentOutput' ? <AgentOutput /> : <RunOutput />
    const { unmount } = render(
      <RouterContext.Provider value={router(screen)}>
        <ToastProvider>{node}</ToastProvider>
      </RouterContext.Provider>,
    )
    const mounted = vi.mocked(runtime.peekAgent).mock.calls.length
    expect(mounted).toBeGreaterThan(0)

    await vi.advanceTimersByTimeAsync(PEEK_INTERVAL_MS - 1)
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(mounted)

    await vi.advanceTimersByTimeAsync(1)
    expect(vi.mocked(runtime.peekAgent).mock.calls.length).toBe(mounted + 1)
    unmount()
  }

  it('polls an agent output on the configured interval', async () => {
    await expectPollAfterConfiguredInterval('AgentOutput')
  })

  it('polls a run output on the configured interval', async () => {
    await expectPollAfterConfiguredInterval('RunOutput')
  })
})
