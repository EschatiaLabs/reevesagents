// `setup` command: the multiplexer row names winmux and its reinstall guidance on native Windows, and keeps the tmux
// row everywhere else. Driven through the real commander program, as `cli-notifications.test.ts` does.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

// No real tmux, CLI or `mcp list` call: tmux and every provider CLI are absent.
vi.mock('node:child_process', () => ({
  execFileSync: vi.fn(() => { throw new Error('absent') }),
  spawnSync: vi.fn(() => ({ status: 1, stdout: '', stderr: '' })),
}))

const originalPlatform = process.platform

function setPlatform(value: typeof originalPlatform): void {
  Object.defineProperty(process, 'platform', { value, configurable: true })
}

let tmp: string
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'reeves-cli-setup-'))
  process.env.REEVES_REGISTRY = tmp
  process.env.REEVES_CONFIG = join(tmp, 'config.json')
})
afterEach(() => {
  setPlatform(originalPlatform)
  delete process.env.REEVES_REGISTRY
  delete process.env.REEVES_CONFIG
  rmSync(tmp, { recursive: true, force: true })
  vi.restoreAllMocks()
})

async function runSetup(args: string[] = []): Promise<string> {
  vi.resetModules()
  const { program } = await import('../src/surfaces/cli/index.js')
  program.exitOverride()
  const out: string[] = []
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => { out.push(parts.join(' ')) })
  try {
    await program.parseAsync(['setup', ...args], { from: 'user' })
    return out.join('\n')
  } finally {
    logSpy.mockRestore()
  }
}

describe('setup command', () => {
  it('shows winmux and reinstall guidance when the native Windows multiplexer is missing', async () => {
    setPlatform('win32')
    const out = await runSetup()
    expect(out).toContain('winmux     missing (required; reinstall reevesagents')
    expect(out).not.toContain('install tmux 3.0+')
  })

  it('keeps the tmux row and install guidance on Linux', async () => {
    setPlatform('linux')
    const out = await runSetup()
    expect(out).toContain('tmux       missing (required; install tmux 3.0+)')
    expect(out).not.toContain('winmux')
  })

  it('prints the same JSON shape on both platforms', async () => {
    setPlatform('win32')
    const win = JSON.parse(await runSetup(['--json'])) as Record<string, unknown>
    setPlatform('linux')
    const linux = JSON.parse(await runSetup(['--json'])) as Record<string, unknown>
    expect(Object.keys(win)).toEqual(Object.keys(linux))
    expect(win.tmuxOk).toBe(false)
  })
})
