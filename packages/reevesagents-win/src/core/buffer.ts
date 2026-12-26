// Output buffering for `read`. tmux capture-pane hands back clean lines of the current
// screen plus scrollback; ConPTY gives us only a live byte stream. The provider CLIs are
// full-screen TUIs that repaint cells with cursor-motion escapes, so the stream goes through
// a headless terminal and `tail` serializes the grid instead of the bytes.

import xtermHeadlessModule from '@xterm/headless'
// CJS package: named import breaks under ESM interop
const { Terminal } = xtermHeadlessModule

const SCROLLBACK_ROWS = 2000

export interface OutputBuffer {
  push(_data: string): void
  tail(_nLines: number): Promise<string>
}

export interface TerminalBufferOptions {
  cols: number
  rows: number
  scrollback?: number
}

export class TerminalBuffer implements OutputBuffer {
  private readonly term: InstanceType<typeof Terminal>

  constructor({ cols, rows, scrollback = SCROLLBACK_ROWS }: TerminalBufferOptions) {
    // The MCP server speaks over stdout, so the terminal must never log there.
    this.term = new Terminal({ cols, rows, scrollback, allowProposedApi: true, logLevel: 'off' })
  }

  push(data: string): void {
    this.term.write(data)
  }

  // The newest n lines, without the blank rows below the last output. A line the terminal
  // wrapped counts as one, so a secret that crosses the right edge still matches redaction.
  async tail(nLines: number): Promise<string> {
    // Writes are parsed asynchronously; this callback runs once everything pushed so far is in.
    await new Promise<void>(resolve => this.term.write('', resolve))
    const n = Number.isFinite(nLines) && nLines > 0 ? Math.floor(nLines) : 1
    const buffer = this.term.buffer.active
    const lines: string[] = []
    let wrapped = ''
    for (let y = buffer.length - 1; y >= 0 && lines.length < n; y--) {
      const row = buffer.getLine(y)
      if (!row) continue
      // Trailing spaces are padding, except on a row that continues on the next one.
      const text = row.translateToString(wrapped === '') + wrapped
      if (row.isWrapped && y > 0) {
        wrapped = text
        continue
      }
      wrapped = ''
      if (lines.length > 0 || text !== '') lines.push(text)
    }
    return lines.reverse().join('\n')
  }
}
