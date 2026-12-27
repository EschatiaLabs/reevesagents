import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkProviderCompatibility, nodeVersionCheck, runDoctor } from '../src/core/doctor.js'

interface FakeProviderScript {
  unix: string
  windows: string
}

function withFakeProviders(scripts: Record<string, FakeProviderScript>, run: () => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'reeves-win-provider-'))
  const originalPath = process.env.PATH
  const isWindows = process.platform === 'win32'
  try {
    for (const [name, script] of Object.entries(scripts)) {
      const file = join(dir, isWindows ? `${name}.cmd` : name)
      writeFileSync(file, isWindows ? script.windows : `#!/bin/sh\n${script.unix}\n`)
      if (!isWindows) chmodSync(file, 0o755)
    }
    const systemPath = isWindows
      ? [join(process.env.SystemRoot ?? 'C:\\Windows', 'System32'), process.env.SystemRoot ?? 'C:\\Windows'].join(delimiter)
      : '/usr/bin:/bin'
    process.env.PATH = `${dir}${delimiter}${systemPath}`
    run()
  } finally {
    process.env.PATH = originalPath
    rmSync(dir, { recursive: true, force: true })
  }
}

function compatibilityCheck(result: ReturnType<typeof runDoctor>) {
  return result.checks.find(check => check.name === 'provider compat')
}

describe('doctor', () => {
  it('node check enforces package minimum 22.12.0', () => {
    expect(nodeVersionCheck('v20.19.0').status).toBe('fail')
    expect(nodeVersionCheck('v22.11.0').status).toBe('fail')
    expect(nodeVersionCheck('v22.11.0').detail).toBe('22.11.0 (need >=22.12.0)')
    expect(nodeVersionCheck('v22.12.0').status).toBe('ok')
    expect(nodeVersionCheck('v24.0.0').status).toBe('ok')
  })

  it('reports a compatible installed provider', () => {
    withFakeProviders(
      {
        claude: {
          unix: 'echo "Usage: claude --dangerously-skip-permissions"',
          windows: '@echo off\r\necho Usage: claude --dangerously-skip-permissions\r\n',
        },
      },
      () => {
        const check = compatibilityCheck(runDoctor())
        expect(check).toEqual({ name: 'provider compat', status: 'ok', detail: 'Claude Code compatible' })
      },
    )
  })

  it('warns about missing features without exposing help output', () => {
    withFakeProviders(
      {
        codex: {
          unix: [
            'echo "Usage: codex --dangerously-bypass-approvals-and-sandbox"',
            'echo "PRIVATE_HELP_OUTPUT"',
          ].join('\n'),
          windows: [
            '@echo off',
            'echo Usage: codex --dangerously-bypass-approvals-and-sandbox',
            'echo PRIVATE_HELP_OUTPUT',
            '',
          ].join('\r\n'),
        },
      },
      () => {
        const check = compatibilityCheck(runDoctor())
        expect(check?.status).toBe('warn')
        expect(check?.detail).toContain('Codex CLI')
        expect(check?.detail).toContain('config override')
        expect(check?.detail).not.toContain('PRIVATE_HELP_OUTPUT')
      },
    )
  })

  it('warns when the help probe fails without exposing stderr', () => {
    withFakeProviders(
      {
        claude: {
          unix: 'echo "PRIVATE_STDERR_OUTPUT" >&2\nexit 1',
          windows: '@echo off\r\necho PRIVATE_STDERR_OUTPUT 1>&2\r\nexit /b 1\r\n',
        },
      },
      () => {
        const check = compatibilityCheck(runDoctor())
        expect(check?.status).toBe('warn')
        expect(check?.detail).toContain('Claude Code')
        expect(check?.detail).toContain('help command failed')
        expect(check?.detail).not.toContain('PRIVATE_STDERR_OUTPUT')
      },
    )
  })

  it('warns when the help probe times out and stays bounded', () => {
    withFakeProviders(
      {
        claude: {
          unix: 'sleep 5\necho "--dangerously-skip-permissions"',
          windows: '@echo off\r\nping -n 6 127.0.0.1 >nul\r\necho --dangerously-skip-permissions\r\n',
        },
      },
      () => {
        const started = Date.now()
        const check = checkProviderCompatibility({ timeoutMs: 100, totalBudgetMs: 1000 })
        expect(Date.now() - started).toBeLessThan(2000)
        expect(check.status).toBe('warn')
        expect(check.detail).toContain('Claude Code')
        expect(check.detail).toContain('help command timed out')
      },
    )
  })
})
