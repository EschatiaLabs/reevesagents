import { describe, expect, it } from 'vitest'
import type { Command } from 'commander'
import { program } from '../src/surfaces/cli/index.js'

function undescribed(command: Command, path: string, missing: string[]): void {
  if (command.description().trim() === '') missing.push(path)
  for (const child of command.commands) undescribed(child, `${path} ${child.name()}`, missing)
}

describe('CLI help', () => {
  it('describes every command and subcommand', () => {
    const missing: string[] = []
    for (const command of program.commands) undescribed(command, command.name(), missing)

    expect(missing).toEqual([])
  })
})
