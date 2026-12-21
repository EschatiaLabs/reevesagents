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
  const previousExitCode = process.exitCode
  process.exitCode = undefined
  try {
    await program.parseAsync(['setup', ...args], { from: 'user' })
    return out.join('\n')
  } finally {
    logSpy.mockRestore()
    process.exitCode = previousExitCode
  }
}

async function runSetupWithExit(args: string[] = []): Promise<{ out: string; exitCode: number | undefined }> {
  vi.resetModules()
  const { program } = await import('../src/surfaces/cli/index.js')
  program.exitOverride()
  const out: string[] = []
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => { out.push(parts.join(' ')) })
  const previousExitCode = process.exitCode
  process.exitCode = undefined
  try {
    await program.parseAsync(['setup', ...args], { from: 'user' })
    return { out: out.join('\n'), exitCode: process.exitCode }
  } finally {
    logSpy.mockRestore()
    process.exitCode = previousExitCode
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

  it('keeps plain setup --json read-only', async () => {
    const { skillsStatus } = await import('../src/core/skills.js')
    const before = skillsStatus()
    const state = JSON.parse(await runSetup(['--json'])) as Record<string, unknown>
    expect(state).toHaveProperty('tmuxOk')
    expect(state).not.toHaveProperty('skills')
    expect(state).not.toHaveProperty('attached')
    expect(skillsStatus()).toEqual(before)
  })

  it('runs onboarding once for setup --attach --json and prints one JSON document', async () => {
    const { out, exitCode } = await runSetupWithExit(['--attach', '--json'])
    const payload = JSON.parse(out) as {
      tmuxOk: boolean
      skills: Array<{ ok: boolean }>
      attached: unknown[]
      verify: unknown
    }
    expect(out.trim().startsWith('{')).toBe(true)
    expect(out).not.toContain('Setting up...')
    expect(out).not.toContain('install tmux')
    expect(out).not.toContain('Two ways to use reevesagents')
    expect(payload.tmuxOk).toBe(false)
    expect(payload.skills.length).toBeGreaterThan(0)
    expect(payload.skills.every(skill => skill.ok)).toBe(true)
    expect(Array.isArray(payload.attached)).toBe(true)
    expect(payload).toHaveProperty('verify')
    // No host CLI is installed in this mock, so attachment cannot succeed.
    expect(exitCode).toBe(1)

    const { skillsStatus } = await import('../src/core/skills.js')
    expect(skillsStatus().every(skill => skill.present && skill.current)).toBe(true)
  })

  it('exits nonzero after printing JSON when attachment verification fails', async () => {
    vi.resetModules()
    vi.doMock('../src/core/onboard.js', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../src/core/onboard.js')>()
      return {
        ...actual,
        runOnboarding: vi.fn(async () => ({
          skills: [{ key: 'claude', label: 'Claude', file: '/tmp/SKILL.md', ok: true, message: 'installed' }],
          attached: [{ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' }],
          verify: { ok: false, detail: 'server did not start' },
        })),
      }
    })
    try {
      const { out, exitCode } = await runSetupWithExit(['--attach', '--json'])
      const payload = JSON.parse(out) as { verify: { ok: boolean }; attached: Array<{ ok: boolean }> }
      expect(payload.attached[0]?.ok).toBe(true)
      expect(payload.verify.ok).toBe(false)
      expect(exitCode).toBe(1)
    } finally {
      vi.doUnmock('../src/core/onboard.js')
    }
  })
})
