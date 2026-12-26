import { execFileSync } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'

export interface UsageHold {
  reason: 'unknown' | 'reserve'
  remaining: number | null
  reset: number | null
  checked: number
  reserve: number
}

export function readCodexUsage(): unknown {
  try {
    const reader = fileURLToPath(new URL('./codex-usage.js', import.meta.url))
    return JSON.parse(execFileSync(process.execPath, [reader], {
      timeout: 6500, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }))
  } catch { return null }
}

export function usageHold(raw: unknown, reserve: number, now: number): UsageHold | undefined {
  const unknown: UsageHold = { reason: 'unknown', remaining: null, reset: null, checked: now, reserve }
  if (!raw || typeof raw !== 'object' || !('readAt' in raw) || typeof raw.readAt !== 'number'
    || !Number.isFinite(raw.readAt) || raw.readAt > now || now - raw.readAt > 30_000) return unknown
  let lowest: UsageHold | undefined
  for (const key of ['primary', 'secondary'] as const) {
    const window = (raw as Record<string, unknown>)[key]
    if (window == null) continue
    if (typeof window !== 'object' || !('usedPercent' in window)) return unknown
    const used = window.usedPercent
    if (typeof used !== 'number' || !Number.isFinite(used) || used < 0 || used > 100) return unknown
    const reset = 'resetsAt' in window ? window.resetsAt : null
    if (reset != null && (typeof reset !== 'number' || !Number.isSafeInteger(reset) || reset * 1000 <= now || reset > 8640000000000)) return unknown
    if (!lowest || 100 - used < lowest.remaining!) {
      lowest = { reason: 'reserve', remaining: 100 - used, reset: reset == null ? null : reset * 1000, checked: raw.readAt, reserve }
    }
  }
  if (!lowest) return unknown
  return lowest.remaining! <= reserve ? lowest : undefined
}

export function usageText(hold: UsageHold): string {
  const reason = hold.reason === 'unknown' ? 'usage unknown' : `${hold.remaining}% left (reserve ${hold.reserve}%)`
  const reset = hold.reset ? ` · resets ${new Date(hold.reset).toISOString()}` : ''
  return `Codex · ${reason}${reset} · checked ${new Date(hold.checked).toISOString()}`
}
