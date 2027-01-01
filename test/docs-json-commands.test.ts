import { describe, expect, it } from 'vitest'
import type { Command } from 'commander'
import { readFileSync, readdirSync } from 'node:fs'
import { program } from '../src/surfaces/cli/index.js'

// A group accepts --json when all of its subcommands do.
function acceptsJson(command: Command): boolean {
  if (command.commands.length > 0) return command.commands.every(acceptsJson)
  return command.options.some(option => option.long === '--json')
}

// The commands named in the list item that says which ones accept --json.
function namedCommands(file: string): string[] {
  const items = readFileSync(file, 'utf-8').split(/\n(?=- |\n)/)
  const list = items.find(item => ['`--json`', '`spawn`', '`runs`'].every(name => item.includes(name))) ?? ''
  return [...list.matchAll(/`([^`]+)`/g)].map(match => match[1]!).filter(name => name !== '--json')
}

describe('--json commands in the docs', () => {
  it.each(readdirSync('.').filter(file => /^AGENTS\..*md$/.test(file)))('%s names every command that accepts --json, and no others', file => {
    const expected = program.commands.filter(acceptsJson).map(command => command.name())
    expect(namedCommands(file).sort()).toEqual(expected.sort())
  })
})
