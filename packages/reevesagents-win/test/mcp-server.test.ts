import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SpawnPty } from '../src/core/pty-runtime.js'

type Server = typeof import('../src/mcp/server.js')
type Runtime = typeof import('../src/core/pty-runtime.js')

let server: Server
let runtime: Runtime

// The server holds its session run at module level, so each test loads a fresh copy.
// The pty is a fake that prints one line, so no provider CLI is started.
beforeEach(async () => {
  vi.resetModules()
  runtime = await import('../src/core/pty-runtime.js')
  server = await import('../src/mcp/server.js')
  runtime.setPlanSpawn(() => ({ file: 'stub', args: [] }))
  runtime.setSpawnPty((() => ({
    pid: 1234,
    onData: (cb: (_d: string) => void) => { cb('stub ready'); return { dispose() {} } },
    onExit: () => ({ dispose() {} }),
    write() {},
    kill() {},
  })) as unknown as SpawnPty)
})

afterEach(() => {
  runtime.resetRuntimeSeams()
})

async function ok(name: string, args: Record<string, unknown>): Promise<any> {
  const result = await server.handleAgentMcpTool(name, args)
  expect(result, result.content[0]!.text).not.toHaveProperty('isError')
  return JSON.parse(result.content[0]!.text)
}

describe('win mcp spawn identifiers', () => {
  it('returns agent_id and run_id on the first and later spawns', async () => {
    const first = await ok('spawn', { provider: 'cc' })
    expect(first.agents).toHaveLength(1)
    expect(first.agent_id).toBe(first.agents[0].id)
    expect(first.run_id).toBe(first.run.id)

    const later = await ok('spawn', { provider: 'codex' })
    expect(later.agent_id).toBe(later.id)
    expect(later.run_id).toBe(first.run_id)
    expect(later.provider).toBe('codex')

    const explicit = await ok('spawn', { run_id: first.run_id, provider: 'kimi' })
    expect(explicit.agent_id).toBe(explicit.id)
    expect(explicit.run_id).toBe(first.run_id)
    expect(new Set([first.agent_id, later.agent_id, explicit.agent_id]).size).toBe(3)

    // The documented ids work as they are in the tools that take them.
    expect(await ok('read', { agent_id: first.agent_id })).toContain('stub ready')
    expect((await ok('stop', { run_id: first.run_id })).id).toBe(first.run.id)
  })
})
