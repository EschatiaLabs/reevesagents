import { afterEach, describe, expect, it, vi } from 'vitest'
import { Command } from 'commander'

const startWebServer = vi.hoisted(() => vi.fn())
const checkWebExtras = vi.hoisted(() => vi.fn(async () => ({ ok: true, missing: [] })))
vi.mock('../src/surfaces/webui/server.js', () => ({ startWebServer }))
vi.mock('../src/surfaces/webui/extras.js', () => ({ checkWebExtras, webExtrasMessage: () => '' }))

afterEach(() => {
  vi.restoreAllMocks()
  startWebServer.mockReset()
  checkWebExtras.mockClear()
})

// The action catches its own error and exits, without returning the promise to
// commander, so the test waits for process.exit instead of for parseAsync.
async function runWeb(port: string): Promise<{ code: number | undefined; err: string }> {
  const { registerWeb } = await import('../src/surfaces/cli/web.js')
  const program = new Command().exitOverride()
  registerWeb(program)
  const err: string[] = []
  vi.spyOn(console, 'error').mockImplementation((...parts) => { err.push(parts.join(' ')) })
  const exited = new Promise<number | undefined>(resolve => {
    vi.spyOn(process, 'exit').mockImplementation(((code?: number) => { resolve(code) }) as never)
  })
  await program.parseAsync(['node', 'reevesagents', 'web', '--port', port, '--no-open'])
  return { code: await exited, err: err.join('\n') }
}

describe('reevesagents web --port', () => {
  it.each(['80a', '0', '70000'])('rejects %s and starts no server', async port => {
    const { code, err } = await runWeb(port)

    expect(code).toBe(1)
    expect(err).toBe('`--port` must be a positive integer (1-65535)')
    expect(checkWebExtras).not.toHaveBeenCalled()
    expect(startWebServer).not.toHaveBeenCalled()
  })
})
