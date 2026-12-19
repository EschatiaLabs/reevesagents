import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import React from 'react'
import { render } from 'ink-testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readTuiOpenToken, writeTuiOpenToken } from '../src/surfaces/tui/open-token.js'
import { Router } from '../src/surfaces/tui/router.js'

const ARROW_DOWN = '\u001B[B'
const ENTER = '\r'
// The Runs page names itself in the breadcrumb; Welcome has no breadcrumb.
const RUNS_PAGE = 'ReevesAgents › Runs'

let registry: string
let savedRegistry: string | undefined

beforeEach(() => {
  savedRegistry = process.env.REEVES_REGISTRY
  // A registry directory that does not exist yet, so the writer has to create it.
  registry = join(mkdtempSync(join(tmpdir(), 'reeves-open-token-')), 'state')
  process.env.REEVES_REGISTRY = registry
})

afterEach(() => {
  vi.useRealTimers()
  if (savedRegistry === undefined) delete process.env.REEVES_REGISTRY
  else process.env.REEVES_REGISTRY = savedRegistry
  rmSync(join(registry, '..'), { recursive: true, force: true })
})

describe('tui-open-token file', () => {
  it('reads an empty token when no TUI was opened yet', () => {
    expect(existsSync(registry)).toBe(false)
    expect(readTuiOpenToken()).toBe('')
  })

  it('writes the current time under the registry and reads it back trimmed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))

    writeTuiOpenToken()

    const path = join(registry, 'tui-open-token')
    expect(readFileSync(path, 'utf-8')).toBe(`${Date.parse('2026-12-01T00:00:00Z')}\n`)
    expect(readTuiOpenToken()).toBe(String(Date.parse('2026-12-01T00:00:00Z')))
  })

  it('gives a new token on the next open', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    writeTuiOpenToken()
    const first = readTuiOpenToken()

    vi.setSystemTime(new Date('2026-12-01T00:00:05Z'))
    writeTuiOpenToken()

    expect(readTuiOpenToken()).not.toBe(first)
  })
})

describe('Router reopen signal', () => {
  async function openRunsFromWelcome() {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    writeTuiOpenToken()
    const view = render(React.createElement(Router))
    expect(view.lastFrame()).toContain('Main Menu')

    view.stdin.write(ARROW_DOWN)
    await vi.advanceTimersByTimeAsync(0)
    view.stdin.write(ENTER)
    await vi.advanceTimersByTimeAsync(0)
    expect(view.lastFrame()).toContain(RUNS_PAGE)
    return view
  }

  it('goes back to Welcome when the CLI writes a new token', async () => {
    const view = await openRunsFromWelcome()

    vi.setSystemTime(new Date('2026-12-01T00:00:10Z'))
    writeTuiOpenToken()
    await vi.advanceTimersByTimeAsync(1000)

    expect(view.lastFrame()).toContain('Main Menu')
    expect(view.lastFrame()).not.toContain(RUNS_PAGE)
    view.unmount()
  })

  it('stays on the current screen while the token is unchanged', async () => {
    const view = await openRunsFromWelcome()
    const before = view.lastFrame()

    await vi.advanceTimersByTimeAsync(3000)

    expect(view.lastFrame()).toContain(RUNS_PAGE)
    expect(view.lastFrame()).toBe(before)
    view.unmount()
  })

  it('ignores an empty token file', async () => {
    const view = await openRunsFromWelcome()

    writeFileSync(join(registry, 'tui-open-token'), '\n', 'utf-8')
    await vi.advanceTimersByTimeAsync(1000)

    expect(view.lastFrame()).toContain(RUNS_PAGE)
    view.unmount()
  })
})
