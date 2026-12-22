import { beforeEach, describe, expect, it, vi } from 'vitest'

// Drive the real commander program while stubbing the installer: these tests pin the
// CLI contract (one JSON document, exit codes), not host processes or MCP startup.
const attach = vi.hoisted(() => vi.fn())
const attachAll = vi.hoisted(() => vi.fn())
const detach = vi.hoisted(() => vi.fn())
const hostStatus = vi.hoisted(() => vi.fn(() => []))
const restartHint = vi.hoisted(() => vi.fn((key: string) => `restart ${key} (start a new session) to load the reevesagents-win tools`))
const verifyServerLaunch = vi.hoisted(() => vi.fn(async (): Promise<{ ok: boolean; detail: string; toolCount?: number }> => (
  { ok: true, detail: 'server started, 3 tools', toolCount: 3 }
)))

vi.mock('../src/mcp/installer.js', () => ({ attach, attachAll, detach, hostStatus, restartHint, verifyServerLaunch }))
vi.mock('../src/mcp/server.js', () => ({ startWinMcpServer: vi.fn() }))
vi.mock('../src/core/doctor.js', () => ({ runDoctor: vi.fn(() => ({ checks: [] })) }))

const attachedCc = { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' }
const attachedCodex = { key: 'codex', label: 'Codex CLI', ok: true, message: 'attached' }

interface RunResult {
  code: number
  lines: string[]
}

async function run(args: string[]): Promise<RunResult> {
  vi.resetModules()
  process.exitCode = 0
  const { program } = await import('../src/cli.js')
  const lines: string[] = []
  const log = vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => {
    lines.push(parts.join(' '))
  })
  try {
    await program.parseAsync(args, { from: 'user' })
  } finally {
    log.mockRestore()
  }
  const code = typeof process.exitCode === 'number' ? process.exitCode : 0
  process.exitCode = 0
  return { code, lines }
}

function json(result: RunResult): Record<string, unknown> {
  expect(result.lines).toHaveLength(1)
  return JSON.parse(result.lines[0]!) as Record<string, unknown>
}

beforeEach(() => {
  attach.mockReset()
  attachAll.mockReset()
  detach.mockReset()
  verifyServerLaunch.mockReset().mockResolvedValue({ ok: true, detail: 'server started, 3 tools', toolCount: 3 })
})

describe('attach --json', () => {
  it('returns the attachment result and the launch verification in one object', async () => {
    attach.mockReturnValue(attachedCc)
    const result = await run(['attach', 'cc', '--json'])

    expect(result.code).toBe(0)
    expect(json(result)).toEqual({
      ok: true,
      attached: [attachedCc],
      verify: { ok: true, detail: 'server started, 3 tools', toolCount: 3 },
    })
  })

  it('returns every attempted host when no CLI is named', async () => {
    attachAll.mockReturnValue([attachedCc, attachedCodex])
    const result = await run(['attach', '--json'])

    expect(attachAll).toHaveBeenCalledWith(undefined)
    expect(result.code).toBe(0)
    expect(json(result).attached).toEqual([attachedCc, attachedCodex])
  })

  it('passes --force through to the installer', async () => {
    attach.mockReturnValue({ key: 'grok', label: 'Grok Build', ok: true, message: 'attached' })
    await run(['attach', 'grok', '--force', '--json'])

    expect(attach).toHaveBeenCalledWith('grok', true)
  })

  it('keeps the success exit code and skips verification when no host is installed', async () => {
    attachAll.mockReturnValue([])
    const result = await run(['attach', '--json'])

    expect(result.code).toBe(0)
    expect(json(result)).toEqual({ ok: true, attached: [], verify: null })
    expect(verifyServerLaunch).not.toHaveBeenCalled()
  })

  it('prints valid JSON and exits nonzero when an attachment fails', async () => {
    attach.mockReturnValue({ key: 'cc', label: 'Claude Code', ok: false, message: 'claude is not installed' })
    const result = await run(['attach', 'cc', '--json'])

    expect(result.code).toBe(1)
    expect(json(result)).toMatchObject({
      ok: false,
      attached: [{ key: 'cc', ok: false, message: 'claude is not installed' }],
      verify: { ok: true },
    })
  })

  it('prints valid JSON and exits nonzero when the server cannot launch', async () => {
    attach.mockReturnValue(attachedCc)
    verifyServerLaunch.mockResolvedValue({ ok: false, detail: 'timed out starting the MCP server' })
    const result = await run(['attach', 'cc', '--json'])

    expect(result.code).toBe(1)
    expect(json(result)).toMatchObject({
      ok: false,
      attached: [attachedCc],
      verify: { ok: false, detail: 'timed out starting the MCP server' },
    })
  })

  it('prints valid JSON and exits nonzero when the host key is unknown', async () => {
    attach.mockImplementation(() => { throw new Error('Unknown CLI: nope') })
    const result = await run(['attach', 'nope', '--json'])

    expect(result.code).toBe(1)
    expect(json(result)).toEqual({ ok: false, attached: [], verify: null, error: 'Unknown CLI: nope' })
  })
})

describe('detach --json', () => {
  it('returns the detach result object', async () => {
    const detached = { key: 'cc', label: 'Claude Code', ok: true, message: 'detached' }
    detach.mockReturnValue(detached)
    const result = await run(['detach', 'cc', '--json'])

    expect(result.code).toBe(0)
    expect(json(result)).toEqual(detached)
  })

  it('prints valid JSON and exits nonzero when detachment fails', async () => {
    detach.mockReturnValue({ key: 'cc', label: 'Claude Code', ok: false, message: 'claude is not installed' })
    const result = await run(['detach', 'cc', '--json'])

    expect(result.code).toBe(1)
    expect(json(result)).toMatchObject({ key: 'cc', ok: false, message: 'claude is not installed' })
  })

  it('prints valid JSON and exits nonzero when the host key is unknown', async () => {
    detach.mockImplementation(() => { throw new Error('Unknown CLI: nope') })
    const result = await run(['detach', 'nope', '--json'])

    expect(result.code).toBe(1)
    expect(json(result)).toEqual({ ok: false, error: 'Unknown CLI: nope' })
  })
})

describe('text output', () => {
  it('keeps the human-readable attach lines and exit code', async () => {
    attach.mockReturnValue(attachedCc)
    const result = await run(['attach', 'cc'])

    expect(result.code).toBe(0)
    expect(result.lines[0]).toBe('  ok Claude Code: attached')
    expect(result.lines[1]).toContain('restart cc')
    expect(result.lines[2]).toBe('  server launch verified: server started, 3 tools')
  })

  it('keeps the human-readable detach line and exit code', async () => {
    detach.mockReturnValue({ key: 'cc', label: 'Claude Code', ok: true, message: 'detached' })
    const result = await run(['detach', 'cc'])

    expect(result.code).toBe(0)
    expect(result.lines).toEqual(['  ok Claude Code: detached'])
  })
})
