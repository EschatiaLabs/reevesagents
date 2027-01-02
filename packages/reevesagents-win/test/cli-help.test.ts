import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

const HOST_KEYS = ['cc', 'codex', 'kimi', 'qwen', 'agy', 'hermes', 'gemini', 'kiro', 'copilot', 'grok', 'opencode'] as const
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLI_PATH = resolve(PACKAGE_ROOT, 'dist', 'cli.js')
const TSUP_CLI = createRequire(import.meta.url).resolve('tsup/dist/cli-default.js')

function runHelp(args: string[]): string {
  const output = execFileSync(process.execPath, [CLI_PATH, ...args], {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
  })
  return output.replace(/\s+/g, ' ')
}

describe('cli help host keys', () => {
  beforeAll(() => {
    // CI runs `pnpm test` before `pnpm build`, so build via tsup here to
    // always exercise the current CLI bundle in a subprocess.
    execFileSync(process.execPath, [TSUP_CLI], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
    })
  })

  it('lists all eleven host keys, including Gemini, Kiro, Copilot, and OpenCode, in top-level help', () => {
    const help = runHelp(['--help'])
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).not.toMatch(/opencode requires manual mcp configuration/i)
  })

  it('lists all eleven host keys, including Gemini, Kiro, Copilot, and OpenCode, in attach --help', () => {
    const help = runHelp(['attach', '--help'])
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).not.toMatch(/opencode requires manual mcp configuration/i)
  })

  it('lists all eleven host keys, including Gemini, Kiro, Copilot, and OpenCode, in detach --help', () => {
    const help = runHelp(['detach', '--help'])
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).not.toMatch(/opencode must be removed manually/i)
  })
})
