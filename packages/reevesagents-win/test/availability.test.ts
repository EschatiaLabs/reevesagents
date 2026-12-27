import { execFileSync } from 'node:child_process'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveBin } from '../src/core/availability.js'

vi.mock('node:child_process', () => ({ execFileSync: vi.fn() }))

const found = (...lines: string[]) =>
  vi.mocked(execFileSync).mockReturnValue(`${lines.join('\r\n')}\r\n`)

const dir = 'C:\\Users\\me\\AppData\\Roaming\\npm'

describe('resolveBin', () => {
  afterEach(() => vi.mocked(execFileSync).mockReset())

  it.each(['cmd', 'bat', 'exe', 'CMD'])('prefers a .%s candidate over the extensionless script', ext => {
    found(`${dir}\\claude`, `${dir}\\claude.${ext}`)
    expect(resolveBin('claude').cmdPath).toBe(`${dir}\\claude.${ext}`)
  })

  it('keeps a single extensionless candidate', () => {
    found('/usr/local/bin/claude')
    expect(resolveBin('claude')).toEqual({ name: 'claude', cmdPath: '/usr/local/bin/claude' })
  })

  it('returns the bare name when the lookup fails', () => {
    vi.mocked(execFileSync).mockImplementation(() => { throw new Error('not found') })
    expect(resolveBin('claude')).toEqual({ name: 'claude', cmdPath: 'claude' })
  })
})
