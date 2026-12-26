// `setup` command: the multiplexer row names winmux and its reinstall guidance on native Windows, and keeps the tmux
// row everywhere else. Driven through the real commander program, as `cli-notifications.test.ts` does.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { SkillActionResult } from '../src/core/skills.js'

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
let savedHome: string | undefined
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'reeves-cli-setup-'))
  savedHome = process.env.REEVES_HOME
  process.env.REEVES_HOME = tmp
  process.env.REEVES_REGISTRY = tmp
  process.env.REEVES_CONFIG = join(tmp, 'config.json')
  process.exitCode = undefined
})
afterEach(() => {
  setPlatform(originalPlatform)
  if (savedHome === undefined) delete process.env.REEVES_HOME
  else process.env.REEVES_HOME = savedHome
  delete process.env.REEVES_REGISTRY
  delete process.env.REEVES_CONFIG
  process.exitCode = undefined
  rmSync(tmp, { recursive: true, force: true })
  vi.doUnmock('../src/core/skills.js')
  vi.restoreAllMocks()
})

async function runCli(args: string[]): Promise<{ out: string, code: number }> {
  vi.resetModules()
  const { program } = await import('../src/surfaces/cli/index.js')
  program.exitOverride()
  const out: string[] = []
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => { out.push(parts.join(' ')) })
  process.exitCode = undefined
  try {
    await program.parseAsync(args, { from: 'user' })
    return {
      out: out.join('\n'),
      code: typeof process.exitCode === 'number' ? process.exitCode : 0,
    }
  } finally {
    logSpy.mockRestore()
    process.exitCode = undefined
  }
}

async function runSetup(args: string[] = []): Promise<string> {
  return (await runCli(['setup', ...args])).out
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
    const { out, code } = await runCli(['setup', '--attach', '--json'])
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
    expect(code).toBe(1)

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
      const { out, code } = await runCli(['setup', '--attach', '--json'])
      const payload = JSON.parse(out) as { verify: { ok: boolean }; attached: Array<{ ok: boolean }> }
      expect(payload.attached[0]?.ok).toBe(true)
      expect(payload.verify.ok).toBe(false)
      expect(code).toBe(1)
    } finally {
      vi.doUnmock('../src/core/onboard.js')
    }
  })

  it('exits nonzero after printing JSON when any attachment fails', async () => {
    vi.resetModules()
    vi.doMock('../src/core/onboard.js', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../src/core/onboard.js')>()
      return {
        ...actual,
        runOnboarding: vi.fn(async () => ({
          skills: [],
          attached: [
            { key: 'cc', label: 'Claude Code', ok: true, message: 'attached' },
            { key: 'codex', label: 'Codex CLI', ok: false, message: 'failed' },
          ],
          verify: { ok: true, detail: 'server started' },
        })),
      }
    })
    try {
      const { out, code } = await runCli(['setup', '--attach', '--json'])
      const payload = JSON.parse(out) as { attached: Array<{ ok: boolean }> }
      expect(payload.attached.map(result => result.ok)).toEqual([true, false])
      expect(code).toBe(1)
    } finally {
      vi.doUnmock('../src/core/onboard.js')
    }
  })
})

describe('skills command', () => {
  it('skills install --json exits 0 when every entry succeeds', async () => {
    const { out, code } = await runCli(['skills', 'install', '--json'])
    const results = JSON.parse(out) as SkillActionResult[]
    expect(code).toBe(0)
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(r => r.ok)).toBe(true)
  })

  it('skills install --json exits 1 when any entry fails', async () => {
    // A regular file where a skill directory belongs forces mkdirSync to fail across all OSes and privileges.
    writeFileSync(join(tmp, '.claude'), 'blocker', 'utf-8')
    const { out, code } = await runCli(['skills', 'install', '--json'])
    const results = JSON.parse(out) as SkillActionResult[]
    expect(code).toBe(1)
    expect(results.some(r => r.key === 'claude' && !r.ok)).toBe(true)
    expect(results.some(r => r.ok)).toBe(true)
  })

  it('skills remove --json exits 0 when every entry succeeds', async () => {
    await runCli(['skills', 'install', '--json'])
    const { out, code } = await runCli(['skills', 'remove', '--json'])
    const results = JSON.parse(out) as SkillActionResult[]
    expect(code).toBe(0)
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(r => r.ok)).toBe(true)
  })

  it('skills remove --json exits 1 when any entry fails', async () => {
    vi.doMock('../src/core/skills.js', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../src/core/skills.js')>()
      return {
        ...actual,
        removeSkills: (): SkillActionResult[] => [
          { key: 'claude', label: 'Claude Code, OpenCode', file: join(tmp, '.claude', 'skills', 'reevesagents', 'SKILL.md'), ok: false, message: 'EACCES: permission denied' },
          { key: 'agents', label: 'Codex, Kimi, OpenCode', file: join(tmp, '.agents', 'skills', 'reevesagents', 'SKILL.md'), ok: true, message: 'removed' },
        ],
      }
    })
    const { out, code } = await runCli(['skills', 'remove', '--json'])
    const results = JSON.parse(out) as SkillActionResult[]
    expect(code).toBe(1)
    expect(results).toHaveLength(2)
    expect(results[0]?.ok).toBe(false)
    expect(results[1]?.ok).toBe(true)
  })
})
