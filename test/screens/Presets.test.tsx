import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Presets } from '../../src/surfaces/tui/screens/Presets.js'
import * as RouterModule from '../../src/surfaces/tui/router.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import { savePreset, listPresets } from '../../src/core/store.js'
import { writeAgent, writeRun } from '../../src/core/runs.js'
import type { AgentRecord, PresetSlot, RunRecord } from '../../src/core/types.js'

vi.mock('../../src/surfaces/tui/router.js')

let tmpDir: string

function slot(overrides: Partial<PresetSlot>): PresetSlot {
  return {
    nickname_template: 'agent',
    provider: 'cc',
    model: '',
    auth_mode: 'default',
    effort: 'default',
    initial_prompt: '',
    working_dir: '',
    permissions: 'ask',
    rc_enabled: false,
    ...overrides,
  }
}

function mockRouter(selectedRunId: string | null = null): void {
  vi.spyOn(RouterModule, 'useRouter').mockReturnValue({
    push: vi.fn(),
    pop: vi.fn(),
    replace: vi.fn(),
    forward: vi.fn(),
    resetStack: vi.fn(),
    screen: 'Presets',
    selectedRunId,
    setSelectedRunId: vi.fn(),
    selectedAgentId: null,
    setSelectedAgentId: vi.fn(),
    selectedCheckName: null,
    setSelectedCheckName: vi.fn(),
    selectedWorkerIdx: null,
    setSelectedWorkerIdx: vi.fn(),
    canBack: false,
    canForward: false,
  } as any)
}

function seedLiveRun(runId = 'run-1'): void {
  const run: RunRecord = {
    id: runId,
    name: 'demo-run',
    status: 'running',
    tmux_session: 'reeves-demo',
    reeves_window_id: '@0',
    reeves_pane_id: '%0',
    root_agent_id: `${runId}-root`,
    working_dir: tmpDir,
    preset_name: null,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
  const root: AgentRecord = {
    id: `${runId}-root`,
    run_id: runId,
    nickname: 'lead',
    provider: 'cc',
    model: 'claude-3-5-sonnet',
    role: 'root',
    working_dir: tmpDir,
    task: 'lead task',
    task_status: 'working',
    task_note: '',
    tmux_session: 'reeves-demo',
    tmux_window_id: '@1',
    tmux_pane_id: '%1',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: 1000,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
  writeRun(run)
  writeAgent(root)
}

const flushInput = () => new Promise(resolve => setTimeout(resolve, 40))

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'reeves-presets-screen-'))
  process.env.REEVES_REGISTRY = tmpDir
  mockRouter()
})

afterEach(() => {
  delete process.env.REEVES_REGISTRY
  rmSync(tmpDir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('Presets screen', () => {
  it('shows the empty state and the actions with no presets', () => {
    const { lastFrame } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )
    const output = lastFrame()!
    expect(output).toContain('No presets yet')
    expect(output).toContain('Start')
    expect(output).toContain('Save Current Run')
  })

  it('lists saved presets', () => {
    savePreset({
      name: 'my-team',
      description: 'two builders',
      working_dir_pattern: '',
      root: slot({ nickname_template: 'lead', provider: 'cc' }),
      workers: [slot({ nickname_template: 'hand', provider: 'codex' })],
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    })

    const { lastFrame } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )
    expect(lastFrame()!).toContain('my-team')
    expect(lastFrame()!).toContain('2 agents')
  })

  it('uses the singular for a preset with no workers', () => {
    savePreset({
      name: 'solo',
      description: '',
      working_dir_pattern: '',
      root: slot({ nickname_template: 'lead' }),
      workers: [],
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
    })

    const { lastFrame, unmount } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )
    expect(lastFrame()).toMatch(/\b1 agent\b/)
    unmount()
  })

  it('saves a run with a non-empty description and displays it in the preset list', async () => {
    seedLiveRun('run-1')
    mockRouter('run-1')

    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )

    // Move to Save Current Run (index 1 when there are no presets) and open the save form.
    stdin.write('\u001B[B')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    const formFrame = lastFrame() ?? ''
    expect(formFrame).toContain('Preset name')
    expect(formFrame).toContain('Description')

    stdin.write('release-team')
    await flushInput()
    stdin.write('\r')
    await flushInput()
    stdin.write('ships weekly builds')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    const saved = listPresets().find(p => p.name === 'release-team')
    expect(saved?.description).toBe('ships weekly builds')
    expect(lastFrame() ?? '').toContain('release-team')
    expect(lastFrame() ?? '').toContain('ships weekly builds')
    unmount()
  })

  it('saves a run with an empty description and keeps the existing behavior', async () => {
    seedLiveRun('run-1')
    mockRouter('run-1')

    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )

    stdin.write('\u001B[B')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    stdin.write('bare-team')
    await flushInput()
    stdin.write('\r')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    const saved = listPresets().find(p => p.name === 'bare-team')
    expect(saved?.description).toBe('')
    expect(lastFrame() ?? '').toContain('bare-team')
    expect(lastFrame() ?? '').toMatch(/\b1 agent\b/)
    unmount()
  })

  it('trims whitespace-only descriptions and lets Esc return from description to name', async () => {
    seedLiveRun('run-1')
    mockRouter('run-1')

    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <Presets />
      </ToastProvider>
    )

    stdin.write('\u001B[B')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    stdin.write('trim-team')
    await flushInput()
    stdin.write('\r')
    await flushInput()
    stdin.write('   ')
    await flushInput()
    stdin.write('\u001B')
    await flushInput()
    stdin.write('-2')
    await flushInput()
    stdin.write('\r')
    await flushInput()
    stdin.write('\r')
    await flushInput()

    const saved = listPresets().find(p => p.name === 'trim-team-2')
    expect(saved?.description).toBe('')
    expect(lastFrame() ?? '').toContain('trim-team-2')
    unmount()
  })
})
