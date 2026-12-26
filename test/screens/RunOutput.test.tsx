// Tests for Run › Output: page keys from agent rows, action rows, and the focused footer.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { RouterContext } from '../../src/surfaces/tui/router.js'
import { RunOutput } from '../../src/surfaces/tui/screens/run/RunOutput.js'
import { ToastProvider } from '../../src/surfaces/tui/contexts/ToastContext.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'
import type { RouterContextValue } from '../../src/surfaces/tui/types.js'

const DOWN = '\u001B[B'
const RIGHT = '\u001B[C'
const LEFT = '\u001B[D'

const viewport = vi.hoisted(() => ({ current: { columns: 100, rows: 40 } }))

vi.mock('ink', async () => {
  const actual = await vi.importActual<typeof import('ink')>('ink')
  return { ...actual, useWindowSize: () => viewport.current }
})

// Eight agents at two per page make four pages in both layouts below.
vi.mock('../../src/core/runs.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runs.js')>('../../src/core/runs.js')
  return {
    ...actual,
    readRun: vi.fn(() => ({ id: 'run-1', name: 'test-run', status: 'running', ended_at: null } as RunRecord)),
    listAgents: vi.fn(() => Array.from({ length: 8 }, (_, idx) => ({
      id: `agent-${idx + 1}`,
      run_id: 'run-1',
      nickname: `worker-${idx + 1}`,
      provider: 'cc',
      model: 'claude-3-5-sonnet',
      ended_at: null,
    } as AgentRecord))),
  }
})

vi.mock('../../src/core/runtime.js', async () => {
  const actual = await vi.importActual<typeof import('../../src/core/runtime.js')>('../../src/core/runtime.js')
  return { ...actual, peekAgent: vi.fn(() => 'sample output') }
})

function openRunOutput() {
  const router = { screen: 'RunOutput', selectedRunId: 'run-1' } as RouterContextValue
  const { stdin, lastFrame, unmount } = render(
    <RouterContext.Provider value={router}>
      <ToastProvider>
        <RunOutput />
      </ToastProvider>
    </RouterContext.Provider>,
  )
  return {
    unmount,
    frame: () => lastFrame() ?? '',
    press: async (...keys: string[]) => {
      for (const key of keys) {
        stdin.write(key)
        await vi.advanceTimersByTimeAsync(75)
      }
    },
  }
}

describe.each([
  ['full', 40],
  ['compact', 12],
])('Run › Output paging in the %s layout', (_layout, rows) => {
  beforeEach(() => {
    viewport.current = { columns: 100, rows }
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('moves one page per key press from an agent row', async () => {
    const { frame, press, unmount } = openRunOutput()

    await press(RIGHT)
    expect(frame()).toContain('page 2 of 4')
    await press(RIGHT)
    expect(frame()).toContain('page 3 of 4')
    await press(LEFT)
    expect(frame()).toContain('page 2 of 4')
    unmount()
  })

  // A page change moves the cursor back to the first agent, so each press starts by returning to the footer.
  it('moves one page per key press from the focused footer', async () => {
    const { frame, press, unmount } = openRunOutput()

    await press(RIGHT, RIGHT, DOWN, DOWN)
    expect(frame()).toMatch(/❯.*page 3 of 4/)
    await press(LEFT)
    expect(frame()).toContain('page 2 of 4')
    await press(DOWN, DOWN)
    expect(frame()).toMatch(/❯.*page 2 of 4/)
    await press(RIGHT)
    expect(frame()).toContain('page 3 of 4')
    unmount()
  })

  it('moves one page per key press from an action row', async () => {
    const { frame, press, unmount } = openRunOutput()

    await press(RIGHT, RIGHT, DOWN, DOWN, DOWN)
    expect(frame()).toMatch(/❯.*Refresh/)
    await press(LEFT)
    expect(frame()).toContain('page 2 of 4')
    await press(DOWN, DOWN, DOWN)
    expect(frame()).toMatch(/❯.*Refresh/)
    await press(RIGHT)
    expect(frame()).toContain('page 3 of 4')
    unmount()
  })
})
