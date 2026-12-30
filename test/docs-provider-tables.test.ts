import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { PROVIDER_REGISTRY } from '../src/core/provider-registry.js'

// The provider ids in the table under a page's heading, read from the column named `id`.
function tableIds(file: string, heading: string): string[] {
  const section = readFileSync(file, 'utf-8').split(/^(?=## )/m).find(part => part.startsWith(`## ${heading}\n`)) ?? ''
  const [header, , ...rows] = section.split('\n')
    .filter(line => line.startsWith('|'))
    .map(line => line.split('|').map(cell => cell.trim()))
  const column = header?.indexOf('id') ?? -1
  return rows.map(cells => (cells[column] ?? '').replaceAll('`', ''))
}

describe('provider tables in the docs', () => {
  it.each([
    ['AGENTS.md', 'Provider ids and aliases'],
    ['README.md', 'Supported CLIs'],
  ])('%s lists every provider in the registry once, and no others', (file, heading) => {
    expect(tableIds(file, heading).sort()).toEqual(Object.keys(PROVIDER_REGISTRY).sort())
  })
})
