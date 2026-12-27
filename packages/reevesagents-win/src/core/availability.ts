// Provider availability and bin resolution on native Windows. npm-installed CLIs
// are .cmd shims; `where` resolves them (claude -> C:\...\claude.cmd). We keep the
// resolved path because pty.spawn cannot run a .cmd by bare name (Node refuses to
// exec .cmd without a shell since a recent security change), so the runtime
// launches it through `cmd.exe /c <cmdPath>` (see pty-runtime.ts). On non-Windows
// we fall back to `which` with the same return shape so the runtime and doctor are
// exercisable off Windows (CI, dev on Linux/macOS).

import {
  execFileSync,
  spawnSync,
  type SpawnSyncOptionsWithStringEncoding,
  type SpawnSyncReturns,
} from 'node:child_process'
import type { Provider } from '../shared/types.js'
import { BIN, PROVIDERS } from '../shared/provider-build.js'
import { PROVIDER_REGISTRY } from '../shared/provider-registry.js'

const LOOKUP = process.platform === 'win32' ? 'where' : 'which'
const HELP_INSPECT_TIMEOUT_MS = 3000
// The budget grows with the catalogue at 1.5s per provider (8s floor); once it
// runs out, the providers left are reported as skipped.
const HELP_INSPECT_TOTAL_BUDGET_MS = Math.max(8000, PROVIDERS.length * 1500)

export interface ResolvedBin {
  name: string
  cmdPath: string
}

export interface ProviderCompatibility {
  provider: Provider
  available: boolean
  ok: boolean
  detail: string
  missing: string[]
}

export interface CompatibilityProbeOptions {
  timeoutMs?: number
  totalBudgetMs?: number
}

// Resolve a provider bin name to an absolute launcher path. `where` can print
// several matches (npm ships an extensionless bash script next to claude.cmd, and
// may list it first); prefer a runnable extension, else the first line. On failure
// return the bare name so the error surfaces at spawn time with the provider's own
// output, not here.
export function resolveBin(bin: string): ResolvedBin {
  try {
    const out = execFileSync(LOOKUP, [bin], { encoding: 'utf8' }).trim()
    const candidates = out.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    const cmdPath = candidates.find(c => /\.(cmd|bat|exe)$/i.test(c)) ?? candidates[0]
    if (cmdPath) return { name: bin, cmdPath }
  } catch {
    // not found on PATH; fall through
  }
  return { name: bin, cmdPath: bin }
}

export function detectAvailable(): Record<Provider, boolean> {
  const result = {} as Record<Provider, boolean>
  for (const provider of PROVIDERS) {
    try {
      execFileSync(LOOKUP, [BIN[provider]], { stdio: 'pipe' })
      result[provider] = true
    } catch {
      result[provider] = false
    }
  }
  return result
}

function missingHelpFeatures(provider: Provider, helpText: string): string[] {
  return PROVIDER_REGISTRY[provider].helpRequirements
    .filter(req => req.tokens.some(token => !helpText.includes(token)))
    .map(req => req.feature)
}

// Tokens that never need cmd.exe quoting (npm CLI help flags look like this).
const isPlainCmdToken = (token: string): boolean =>
  /^[A-Za-z0-9_:@%+=,./\\-]+$/.test(token)

// On Windows npm-installed providers are .cmd shims, which spawnSync cannot run
// without a shell. Quote each argument the same way the unix provider probe does.
function spawnHelp(cmdPath: string, args: readonly string[], timeoutMs: number): SpawnSyncReturns<string> {
  const options: SpawnSyncOptionsWithStringEncoding = {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: timeoutMs,
    windowsHide: true,
  }
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(cmdPath)) {
    const safeArgs = args.map(token =>
      isPlainCmdToken(token)
        ? token
        : '"' + token.replace(/["\\^&|<>()!%]/g, '').replace(/\s+/g, ' ') + '"',
    )
    return spawnSync(`"${cmdPath}"`, safeArgs, {
      ...options,
      shell: true,
      windowsVerbatimArguments: true,
    })
  }
  return spawnSync(cmdPath, [...args], options)
}

function failedProbe(provider: Provider, detail: string): ProviderCompatibility {
  return {
    provider,
    available: true,
    ok: false,
    detail,
    missing: ['help inspection'],
  }
}

function probeProvider(provider: Provider, timeoutMs: number): ProviderCompatibility {
  const def = PROVIDER_REGISTRY[provider]
  const args = def.helpArgs ?? ['--help']
  const resolved = resolveBin(def.bin)
  const inspected = spawnHelp(resolved.cmdPath, args, timeoutMs)

  if (inspected.error) {
    const code = (inspected.error as { code?: unknown }).code
    return failedProbe(provider, code === 'ETIMEDOUT' ? 'help command timed out' : 'help command failed')
  }

  const help = `${inspected.stdout ?? ''}\n${inspected.stderr ?? ''}`
  if (inspected.status !== 0) {
    return failedProbe(provider, inspected.signal ? 'help command timed out' : 'help command failed')
  }

  const missing = missingHelpFeatures(provider, help)
  return {
    provider,
    available: true,
    ok: missing.length === 0,
    detail: missing.length === 0 ? 'compatible' : `missing ${missing.join(', ')}`,
    missing,
  }
}

// Probe each installed provider's --help output once, with a per-command timeout
// and a total budget so an obsolete or wedged CLI cannot stall doctor.
export function inspectProviderCompatibility(
  options: CompatibilityProbeOptions = {},
): Record<Provider, ProviderCompatibility> {
  const available = detectAvailable()
  const timeoutMs = options.timeoutMs ?? HELP_INSPECT_TIMEOUT_MS
  const totalBudgetMs = options.totalBudgetMs ?? HELP_INSPECT_TOTAL_BUDGET_MS
  const deadline = Date.now() + totalBudgetMs
  const result = {} as Record<Provider, ProviderCompatibility>

  for (const provider of PROVIDERS) {
    if (!available[provider]) {
      result[provider] = {
        provider,
        available: false,
        ok: true,
        detail: 'not installed',
        missing: [],
      }
      continue
    }

    const remaining = deadline - Date.now()
    if (remaining <= 0) {
      result[provider] = failedProbe(provider, 'help inspection skipped after timeout budget')
      continue
    }
    result[provider] = probeProvider(provider, Math.min(timeoutMs, remaining))
  }

  return result
}
