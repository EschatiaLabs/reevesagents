import { describe, expect, it, vi } from 'vitest'
import type { Command } from 'commander'

const HOST_KEYS = ['cc', 'codex', 'kimi', 'qwen', 'agy', 'hermes', 'grok', 'opencode'] as const

async function loadProgram(): Promise<Command> {
  vi.resetModules()
  const { program } = await import('../src/cli.js')
  return program
}

function captureHelp(command: Command): string {
  let help = ''
  command.configureOutput({ writeOut: text => { help += text } })
  command.outputHelp()
  return help.replace(/\s+/g, ' ')
}

describe('cli help host keys', () => {
  it('lists all eight host keys and manual OpenCode setup in top-level help', async () => {
    const help = captureHelp(await loadProgram())
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).toMatch(/opencode requires manual mcp configuration/i)
  })

  it('lists all eight host keys and manual OpenCode setup in attach --help', async () => {
    const program = await loadProgram()
    const attach = program.commands.find(command => command.name() === 'attach')!
    const help = captureHelp(attach)
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).toMatch(/opencode requires manual mcp configuration/i)
  })

  it('lists all eight host keys and manual OpenCode removal in detach --help', async () => {
    const program = await loadProgram()
    const detach = program.commands.find(command => command.name() === 'detach')!
    const help = captureHelp(detach)
    for (const key of HOST_KEYS) {
      expect(help).toMatch(new RegExp(`\\b${key}\\b`))
    }
    expect(help).toMatch(/opencode must be removed manually/i)
  })
})
