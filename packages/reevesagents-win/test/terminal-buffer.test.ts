import { describe, expect, it } from 'vitest'
import { TerminalBuffer } from '../src/core/buffer.js'

function buffer(options: Partial<{ cols: number; rows: number; scrollback: number }> = {}): TerminalBuffer {
  return new TerminalBuffer({ cols: 40, rows: 6, ...options })
}

describe('TerminalBuffer line count', () => {
  it('returns the newest lines and leaves out the blank rows below them', async () => {
    const buf = buffer()
    buf.push('one\r\ntwo\r\nthree\r\nfour\r\n')
    expect(await buf.tail(2)).toBe('three\nfour')
    expect(await buf.tail(1)).toBe('four')
  })

  it('returns everything when asked for more lines than it holds', async () => {
    const buf = buffer()
    buf.push('x\r\n\r\ny')
    expect(await buf.tail(50)).toBe('x\n\ny')
  })

  it('returns an empty string before any output', async () => {
    expect(await buffer().tail(20)).toBe('')
  })

  it('coerces a non-positive or non-finite line count to one line', async () => {
    const buf = buffer()
    buf.push('p\r\nq\r\nr')
    expect(await buf.tail(0)).toBe('r')
    expect(await buf.tail(-4)).toBe('r')
    expect(await buf.tail(Number.NaN)).toBe('r')
  })

  it('reads past the screen into scrollback and drops the oldest rows at the cap', async () => {
    const buf = buffer({ rows: 3, scrollback: 2 })
    buf.push(Array.from({ length: 10 }, (_, i) => `line ${i}`).join('\r\n'))
    expect(await buf.tail(50)).toBe('line 5\nline 6\nline 7\nline 8\nline 9')
  })

  it('counts a line the terminal wrapped as one and keeps the spaces at the edge', async () => {
    const buf = buffer({ cols: 10 })
    buf.push('before\r\nabcdefgh  ijkl')
    expect(await buf.tail(1)).toBe('abcdefgh  ijkl')
    expect(await buf.tail(2)).toBe('before\nabcdefgh  ijkl')
  })
})

describe('TerminalBuffer rendering', () => {
  it('drops color codes and joins a sequence split across pushes', async () => {
    const buf = buffer()
    buf.push('\x1b[3')
    buf.push('1mred\x1b[0m plain')
    expect(await buf.tail(5)).toBe('red plain')
  })

  it('overwrites cells on cursor movement', async () => {
    const buf = buffer()
    buf.push('status: working\r\nprompt')
    buf.push('\x1b[1;9Hblocked\x1b[2;1H')
    expect(await buf.tail(5)).toBe('status: blocked\nprompt')
  })

  it('applies line clearing', async () => {
    const buf = buffer()
    buf.push('a long progress line\r\x1b[2Kdone\r\nkeep this, not this\x1b[10D\x1b[K')
    expect(await buf.tail(5)).toBe('done\nkeep this')
  })

  it('replaces the frame on screen clearing', async () => {
    const buf = buffer()
    buf.push('old one\r\nold two\r\nold three')
    buf.push('\x1b[2J\x1b[Hnew frame')
    expect(await buf.tail(20)).toBe('new frame')
  })

  it('keeps one frame when a TUI redraws in place', async () => {
    const buf = buffer()
    buf.push('spinner 0\r\n> input')
    for (let i = 1; i <= 50; i++) buf.push(`\x1b[1A\r\x1b[Jspinner ${i}\r\n> input`)
    expect(await buf.tail(20)).toBe('spinner 50\n> input')
  })

  it('reads the alternate screen while it is active, then the normal one', async () => {
    const buf = buffer()
    buf.push('shell\r\n\x1b[?1049h\x1b[Hfull screen')
    expect(await buf.tail(5)).toBe('full screen')
    buf.push('\x1b[?1049l')
    expect(await buf.tail(5)).toBe('shell')
  })
})
