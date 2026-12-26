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
