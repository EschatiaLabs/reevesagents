import { expect, it } from 'vitest'
import { usageHold, usageText } from '../src/core/codex-reserve.js'
import { setConfigValues } from '../src/core/config.js'

it('checks both windows and reports the limiting reset time', () => {
  const raw = { readAt: 1000, primary: { usedPercent: 90 }, secondary: { usedPercent: 95, resetsAt: 3600 } }
  const held = usageHold(raw, 10, 1000)!
  expect(held).toMatchObject({ remaining: 5, reset: 3600000 })
  expect(usageText(held)).toContain('01:00:00')
  expect(usageHold(raw, 4, 1000)).toBeUndefined()
  expect(usageHold(raw, 4, 32000)?.reason).toBe('unknown')
})

it('treats missing or malformed readings as unknown and rejects invalid reserves', () => {
  for (const primary of [null, {}, { usedPercent: -1 }, { usedPercent: 105 }, { usedPercent: 1, resetsAt: 1 }]) {
    expect(usageHold({ readAt: 2000, primary }, 10, 2000)?.reason).toBe('unknown')
  }
  for (const n of [-1, 1.2, 101]) expect(() => setConfigValues({ codex_reserve_percent: n })).toThrow()
})
