import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkProviderCompatibility, nodeVersionCheck, runDoctor } from '../src/core/doctor.js'

function withFakeProviders(scripts: Record<string, string>, run: () => void): void {
  const dir = mkdtempSync(join(tmpdir(), 'reeves-win-provider-'))
  const originalPath = process.env.PATH
  try {
    for (const [name, body] of Object.entries(scripts)) {
      const file = join(dir, name)
      writeFileSync(file, `#!/bin/sh\n${body}\n`)
      chmodSync(file, 0o755)
    }
    process.env.PATH = `${dir}:/usr/bin:/bin`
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

  it.skipIf(process.platform === 'win32')('reports a compatible installed provider', () => {
    withFakeProviders(
      { claude: 'echo "Usage: claude --dangerously-skip-permissions"' },
      () => {
        const check = compatibilityCheck(runDoctor())
        expect(check).toEqual({ name: 'provider compat', status: 'ok', detail: 'Claude Code compatible' })
      },
    )
  })

  it.skipIf(process.platform === 'win32')('warns about missing features without exposing help output', () => {
    withFakeProviders(
      {
        codex: [
          'echo "Usage: codex --dangerously-bypass-approvals-and-sandbox"',
          'echo "PRIVATE_HELP_OUTPUT"',
        ].join('\n'),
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

  it.skipIf(process.platform === 'win32')('warns when the help probe fails without exposing stderr', () => {
    withFakeProviders(
      { claude: 'echo "PRIVATE_STDERR_OUTPUT" >&2\nexit 1' },
      () => {
        const check = compatibilityCheck(runDoctor())
        expect(check?.status).toBe('warn')
        expect(check?.detail).toContain('Claude Code')
        expect(check?.detail).toContain('help command failed')
        expect(check?.detail).not.toContain('PRIVATE_STDERR_OUTPUT')
      },
    )
  })

  it.skipIf(process.platform === 'win32')('warns when the help probe times out and stays bounded', () => {
    withFakeProviders(
      { claude: 'sleep 5\necho "--dangerously-skip-permissions"' },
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
