import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Drive the CLI commands through the real commander program without touching real
// CLIs or launching an MCP server: installer and doctor calls are routed through
// these mocks, matching the installer tests' isolation from the environment.
const mocks = vi.hoisted(() => ({
  attach: vi.fn(),
  attachAll: vi.fn(),
  detach: vi.fn(),
  hostStatus: vi.fn(() => []),
  restartHint: vi.fn((key: string) => `restart ${key}`),
  verifyServerLaunch: vi.fn(),
  runDoctor: vi.fn(() => ({ checks: [] })),
  startWinMcpServer: vi.fn(),
}))

vi.mock('../src/mcp/installer.js', () => ({
  attach: mocks.attach,
  attachAll: mocks.attachAll,
  detach: mocks.detach,
  hostStatus: mocks.hostStatus,
  restartHint: mocks.restartHint,
  verifyServerLaunch: mocks.verifyServerLaunch,
}))
vi.mock('../src/core/doctor.js', () => ({ runDoctor: mocks.runDoctor }))
vi.mock('../src/mcp/server.js', () => ({ startWinMcpServer: mocks.startWinMcpServer }))

interface CliRun {
  lines: string[]
  exitCode: typeof process.exitCode
}

async function runCli(args: string[]): Promise<CliRun> {
  vi.resetModules()
  const originalArgv = process.argv
  process.argv = ['node', 'reevesagents-win', ...args]
  const lines: string[] = []
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => { lines.push(parts.join(' ')) })
  try {
    await import('../src/cli.js')
    await new Promise(resolve => setTimeout(resolve, 0))
    return { lines, exitCode: process.exitCode }
  } finally {
    logSpy.mockRestore()
    process.argv = originalArgv
  }
}

const attachOk = { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' }
const attachFail = { key: 'cc', label: 'Claude Code', ok: false, message: 'failed' }
const verifyOk = { ok: true, detail: 'server started, 12 tools', toolCount: 12 }
const verifyFail = { ok: false, detail: 'timed out starting the MCP server' }

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset()
  mocks.hostStatus.mockReturnValue([])
  mocks.restartHint.mockImplementation((key: string) => `restart ${key}`)
  mocks.runDoctor.mockReturnValue({ checks: [] })
  process.exitCode = undefined
})

afterEach(() => {
  process.exitCode = undefined
  vi.restoreAllMocks()
})

describe('attach --json', () => {
  it('prints one document for a single host', async () => {
    mocks.attach.mockReturnValue(attachOk)
    mocks.verifyServerLaunch.mockResolvedValue(verifyOk)
    const out = await runCli(['attach', 'cc', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: true, attached: [attachOk], verify: verifyOk })
    expect(out.exitCode).toBeUndefined()
    expect(mocks.attach).toHaveBeenCalledWith('cc', undefined)
    expect(mocks.verifyServerLaunch).toHaveBeenCalledTimes(1)
  })

  it('attaches all installed hosts when no cli is given', async () => {
    const results = [attachOk, { ...attachOk, key: 'codex', label: 'Codex CLI' }]
    mocks.attachAll.mockReturnValue(results)
    mocks.verifyServerLaunch.mockResolvedValue(verifyOk)
    const out = await runCli(['attach', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: true, attached: results, verify: verifyOk })
    expect(out.exitCode).toBeUndefined()
    expect(mocks.attachAll).toHaveBeenCalledWith(undefined)
  })

  it('keeps the bare attach no-host result truthful without verifying', async () => {
    mocks.attachAll.mockReturnValue([])
    const out = await runCli(['attach', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: true, attached: [], verify: null })
    expect(out.exitCode).toBeUndefined()
    expect(mocks.verifyServerLaunch).not.toHaveBeenCalled()
  })

  it('exits 1 when attaching fails', async () => {
    mocks.attach.mockReturnValue(attachFail)
    mocks.verifyServerLaunch.mockResolvedValue(verifyOk)
    const out = await runCli(['attach', 'cc', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: false, attached: [attachFail], verify: verifyOk })
    expect(out.exitCode).toBe(1)
  })

  it('exits 1 when launch verification fails', async () => {
    mocks.attach.mockReturnValue(attachOk)
    mocks.verifyServerLaunch.mockResolvedValue(verifyFail)
    const out = await runCli(['attach', 'cc', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: false, attached: [attachOk], verify: verifyFail })
    expect(out.exitCode).toBe(1)
  })
})

describe('an unknown host with --json', () => {
  const unknown = { key: 'nosuch', label: 'nosuch', ok: false, message: 'Unknown CLI: nosuch' }

  it('attach reports it as a failed result and exits 1', async () => {
    mocks.attach.mockImplementation(() => { throw new Error('Unknown CLI: nosuch') })
    mocks.verifyServerLaunch.mockResolvedValue(verifyOk)
    const out = await runCli(['attach', 'nosuch', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual({ ok: false, attached: [unknown], verify: verifyOk })
    expect(out.exitCode).toBe(1)
  })

  it('detach reports it as a failed result and exits 1', async () => {
    mocks.detach.mockImplementation(() => { throw new Error('Unknown CLI: nosuch') })
    const out = await runCli(['detach', 'nosuch', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual(unknown)
    expect(out.exitCode).toBe(1)
  })
})

describe('detach --json', () => {
  it('prints the detach result on success', async () => {
    const result = { key: 'cc', label: 'Claude Code', ok: true, message: 'detached' }
    mocks.detach.mockReturnValue(result)
    const out = await runCli(['detach', 'cc', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual(result)
    expect(out.exitCode).toBeUndefined()
  })

  it('prints the detach result and exits 1 on failure', async () => {
    const result = { key: 'cc', label: 'Claude Code', ok: false, message: 'not installed' }
    mocks.detach.mockReturnValue(result)
    const out = await runCli(['detach', 'cc', '--json'])
    expect(out.lines).toHaveLength(1)
    expect(JSON.parse(out.lines[0]!)).toEqual(result)
    expect(out.exitCode).toBe(1)
  })
})
