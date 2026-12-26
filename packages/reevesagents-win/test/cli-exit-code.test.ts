// Exit codes of the attach and setup commands when host CLIs are, or are not, installed.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const attached = { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' }
const attachAll = vi.fn()

vi.mock('../src/mcp/installer.js', () => ({
  attach: vi.fn(),
  attachAll,
  detach: vi.fn(),
  hostStatus: () => [],
  restartHint: () => 'restart it',
  verifyServerLaunch: async () => ({ ok: true, detail: 'ok' }),
}))
vi.mock('../src/core/doctor.js', () => ({ runDoctor: () => ({ checks: [] }) }))
vi.mock('../src/mcp/server.js', () => ({ startWinMcpServer: vi.fn() }))

// The CLI parses process.argv when it is imported, so each run needs a fresh module.
async function run(...args: string[]): Promise<{ code: number; output: string }> {
  vi.resetModules()
  process.argv = ['node', 'reevesagents-win', ...args]
  process.exitCode = undefined
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  await import('../src/cli.js')
  await vi.waitFor(() => expect(log).toHaveBeenCalled())
  await new Promise(resolve => setTimeout(resolve, 0))
  return { code: Number(process.exitCode ?? 0), output: log.mock.calls.flat().join('\n') }
}

describe('host CLI exit codes', () => {
  const argv = process.argv
  const exitCode = process.exitCode

  beforeEach(() => attachAll.mockReset())
  afterEach(() => {
    process.argv = argv
    process.exitCode = exitCode
    vi.restoreAllMocks()
  })

  it.each(['attach', 'setup'])('%s exits 1 when no drivable host CLI is installed', async command => {
    attachAll.mockReturnValue([])
    const { code, output } = await run(command)
    expect(output).toContain('no drivable host CLIs are installed')
    expect(code).toBe(1)
  })

  it.each(['attach', 'setup'])('%s exits 0 when a host CLI was attached', async command => {
    attachAll.mockReturnValue([attached])
    const { code, output } = await run(command)
    expect(output).toContain('ok Claude Code: attached')
    expect(code).toBe(0)
  })
})
