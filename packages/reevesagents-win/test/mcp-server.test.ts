import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SpawnPty } from '../src/core/pty-runtime.js'

type Server = typeof import('../src/mcp/server.js')
type Runtime = typeof import('../src/core/pty-runtime.js')
type Registry = typeof import('../src/core/registry.js')

let server: Server
let runtime: Runtime
let tmpRegistry: string
let prevRegistry: string | undefined

function installFakePty(rt: Runtime): void {
  rt.setPlanSpawn(() => ({ file: 'stub', args: [] }))
  rt.setSpawnPty((() => ({
    pid: 1234,
    onData: (cb: (_d: string) => void) => { cb('stub ready'); return { dispose() {} } },
    onExit: () => ({ dispose() {} }),
    write() {},
    kill() {},
  })) as unknown as SpawnPty)
}

async function loadOwner(): Promise<{ server: Server; runtime: Runtime; registry: Registry }> {
  vi.resetModules()
  const registry = await import('../src/core/registry.js')
  const rt = await import('../src/core/pty-runtime.js')
  const srv = await import('../src/mcp/server.js')
  installFakePty(rt)
  return { server: srv, runtime: rt, registry }
}

// The server holds its session run at module level, so each test loads a fresh copy.
// The pty is a fake that prints one line, so no provider CLI is started.
beforeEach(async () => {
  prevRegistry = process.env.REEVES_WIN_REGISTRY
  tmpRegistry = mkdtempSync(join(tmpdir(), 'reeves-win-mcp-test-'))
  process.env.REEVES_WIN_REGISTRY = tmpRegistry
  const owner = await loadOwner()
  runtime = owner.runtime
  server = owner.server
})

afterEach(() => {
  runtime.resetRuntimeSeams()
  if (prevRegistry === undefined) delete process.env.REEVES_WIN_REGISTRY
  else process.env.REEVES_WIN_REGISTRY = prevRegistry
  rmSync(tmpRegistry, { recursive: true, force: true })
})

async function ok(name: string, args: Record<string, unknown>, target: Server = server): Promise<any> {
  const result = await target.handleAgentMcpTool(name, args)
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

describe('win mcp multi-session ownership', () => {
  it('preserves another live owner run on startup reconciliation and blocks non-owning stop', async () => {
    const owner1 = await loadOwner()
    owner1.registry.reconcileOnStart()
    const spawned = await ok('spawn', { provider: 'cc' }, owner1.server)

    // A second logical MCP owner starts against the same REEVES_WIN_REGISTRY.
    const owner2 = await loadOwner()
    const reconciled = owner2.registry.reconcileOnStart()
    expect(reconciled.archived).not.toContain(spawned.run_id)

    // Owner 1's run is still active in the registry and driveable by owner 1.
    expect(owner1.registry.listRuns().map(r => r.id)).toContain(spawned.run_id)
    expect(await ok('read', { agent_id: spawned.agent_id }, owner1.server)).toContain('stub ready')

    // Owner 2 cannot spawn a worker into owner 1's live run.
    const deniedSpawn = await owner2.server.handleAgentMcpTool('spawn', { run_id: spawned.run_id, provider: 'codex' })
    expect(deniedSpawn).toMatchObject({ isError: true })

    // Owner 2 cannot stop or archive owner 1's live run.
    const denied = await owner2.server.handleAgentMcpTool('stop', { run_id: spawned.run_id })
    expect(denied).toMatchObject({ isError: true })
    expect(owner1.registry.listRuns().map(r => r.id)).toContain(spawned.run_id)
    expect(await ok('read', { agent_id: spawned.agent_id }, owner1.server)).toContain('stub ready')

    // Owner 1 can still stop and archive its own run.
    const stopped = await ok('stop', { run_id: spawned.run_id }, owner1.server)
    expect(stopped.id).toBe(spawned.run_id)
    expect(owner1.registry.listRuns().map(r => r.id)).not.toContain(spawned.run_id)

    owner2.runtime.resetRuntimeSeams()
    owner1.runtime.resetRuntimeSeams()
  })

  it('archives runs left by a dead owner as stale on a later startup', async () => {
    const owner1 = await loadOwner()
    const spawned = await ok('spawn', { provider: 'cc' }, owner1.server)

    // Simulate owner 1 dying before owner 2 starts up.
    const owner2 = await loadOwner()
    owner2.registry.setIsPidAliveForTest(() => false)
    try {
      const reconciled = owner2.registry.reconcileOnStart()
      expect(reconciled.archived).toContain(spawned.run_id)
      expect(owner2.registry.listRuns()).toEqual([])
      expect(owner2.registry.listRunHistory().find(r => r.id === spawned.run_id)?.status).toBe('stale')
    } finally {
      owner2.registry.setIsPidAliveForTest(null)
      owner2.runtime.resetRuntimeSeams()
      owner1.runtime.resetRuntimeSeams()
    }
  })

  it('archives a run as stale when a live PID has a different process start time', async () => {
    const owner1 = await loadOwner()
    owner1.registry.setProcessStartTimeForTest(() => 'linux:1000')
    const spawned = await ok('spawn', { provider: 'cc' }, owner1.server)

    // Same live PID, but OS reused it for a newer process with a different start time.
    const owner2 = await loadOwner()
    owner2.registry.setIsPidAliveForTest(() => true)
    owner2.registry.setProcessStartTimeForTest(() => 'linux:9999')
    try {
      const reconciled = owner2.registry.reconcileOnStart()
      expect(reconciled.archived).toContain(spawned.run_id)
      expect(owner2.registry.listRuns()).toEqual([])
      expect(owner2.registry.listRunHistory().find(r => r.id === spawned.run_id)?.status).toBe('stale')
    } finally {
      owner2.registry.setIsPidAliveForTest(null)
      owner2.registry.setProcessStartTimeForTest(null)
      owner1.registry.setProcessStartTimeForTest(null)
      owner2.runtime.resetRuntimeSeams()
      owner1.runtime.resetRuntimeSeams()
    }
  })
})
