// Agent prompt and task status display across the run screens.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { stripVTControlCharacters } from 'node:util'
import { render } from 'ink-testing-library'
import { Router, RouterContext } from '../../src/surfaces/tui/router.js'
import type { RouterContextValue } from '../../src/surfaces/tui/types.js'
import { LanguageProvider } from '../../src/surfaces/tui/contexts/LanguageContext.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import { RunAgents } from '../../src/surfaces/tui/screens/run/RunAgents.js'
import { AgentDetail } from '../../src/surfaces/tui/screens/run/AgentDetail.js'
import { AgentTask } from '../../src/surfaces/tui/screens/run/AgentTask.js'
import { loadConfig, saveConfig } from '../../src/core/config.js'
import * as runsState from '../../src/core/runs.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'

const mockAgent: AgentRecord = {
  id: 'agent-1',
  run_id: 'run-1',
  nickname: 'root',
  provider: 'cc',
  model: 'claude-3-5-sonnet',
  role: 'root',
  working_dir: '/tmp/test',
  task: 'analyze code',
  task_status: 'working',
  task_note: 'reviewing module.ts',
  tmux_session: 'reeves-123',
  tmux_window_id: '1',
  tmux_pane_id: '0',
  rc_enabled: false,
  permissions: 'ask',
  inbox: [],
  last_seen: Date.now() - 5000,
  started_at: '2026-05-22T10:00:00Z',
  ended_at: null,
}

const mockRun: RunRecord = {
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

vi.mock('../../src/core/runs.js', async () => {
  const actual = await vi.importActual('../../src/core/runs.js')
  return {
    ...actual,
    findAgent: vi.fn(() => mockAgent),
    listAgents: vi.fn(() => [mockAgent]),
    readRun: vi.fn(() => mockRun),
    updateAgent: vi.fn(),
  }
})

describe('localized task status', () => {
  afterEach(() => {
    vi.mocked(runsState.findAgent).mockReset()
    vi.mocked(runsState.listAgents).mockReset()
  })

  function frame(Screen: typeof AgentTask, agent: AgentRecord) {
    vi.mocked(runsState.findAgent).mockReturnValue(agent)
    vi.mocked(runsState.listAgents).mockReturnValue([agent])
    const router = { selectedRunId: agent.run_id, selectedAgentId: agent.id } as RouterContextValue
    const { lastFrame, unmount } = render(
      <RouterContext.Provider value={router}>
        <LanguageProvider><ToastProvider><Screen /></ToastProvider></LanguageProvider>
      </RouterContext.Provider>,
    )
    const text = stripVTControlCharacters(lastFrame() ?? '')
    unmount()
    return text
  }

  it.each([
    ['de', 'queued', 'wartet'],
    ['es', 'working', 'trabajando'],
    ['de', 'done', 'fertig'],
    ['es', 'failed', 'falló'],
    ['de', 'blocked', 'blockiert'],
  ] as const)('shows %s translations for %s in the list, detail and prompt', (language, status, label) => {
    const cfg = loadConfig()
    cfg.global.language = language
    saveConfig(cfg)
    // Keep the header short enough for the full translated status at 100 columns.
    const agent: AgentRecord = { ...mockAgent, provider: 'codex', task_status: status, task_note: '' }
    expect(frame(RunAgents, agent)).toContain(label)
    expect(frame(AgentDetail, agent)).toContain(label)
    // Both the header metadata and the status row show the same label.
    expect(frame(AgentTask, agent).split('\n').filter(line => line.includes(label))).toHaveLength(2)
  })

  it('keeps notes verbatim even when the text matches a UI phrase', () => {
    const cfg = loadConfig()
    cfg.global.language = 'de'
    saveConfig(cfg)
    const agent = { ...mockAgent, task_note: 'Back' }
    expect(frame(RunAgents, agent)).toContain('Back')
    expect(frame(AgentTask, agent)).toContain('Back')
  })
})

describe('AgentTask screen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('mocks findAgent with task status data', () => {
    const agent = runsState.findAgent('agent-1')
    expect(agent.task).toBe('analyze code')
    expect(agent.task_status).toBe('working')
    expect(agent.task_note).toBe('reviewing module.ts')
  })

  it('mocks updateAgent spy available for testing', () => {
    const updateAgentSpy = vi.mocked(runsState.updateAgent)
    expect(updateAgentSpy).toBeDefined()
    expect(typeof updateAgentSpy).toBe('function')
  })

  it('mocks readRun with test run data', () => {
    const run = runsState.readRun('run-1')
    expect(run.name).toBe('test-run')
    expect(run.id).toBe('run-1')
  })

  it('agent has last_seen timestamp', () => {
    const agent = runsState.findAgent('agent-1')
    expect(typeof agent.last_seen).toBe('number')
    expect(agent.last_seen).toBeGreaterThan(0)
  })

  it('renders Router without errors', () => {
    const { lastFrame, unmount } = render(
      <Router initialScreen="Runs" />
    )
    const frame = lastFrame() ?? ''
    expect(frame).toContain('ReevesAgents')
    unmount()
  })
})
