import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

function installerHostIds(): string[] {
  const source = readFileSync('src/surfaces/mcp/installer.ts', 'utf-8')
  return [...source.matchAll(/^\s*provider:\s*'([^']+)',/gm)].map(match => match[1]!)
}

function guideHostIds(): string[] {
  const guide = readFileSync('docs/GUIDE.md', 'utf-8')
  const match = guide.match(/^- CLIs that can host this today:\s*(.+)\.$/m)
  expect(match, 'docs/GUIDE.md should list the hostable CLIs').not.toBeNull()
  return match![1]!
    .split(',')
    .map(part => part.replace(/\s*\([^)]*\)/g, '').trim())
    .filter(Boolean)
}

describe('MCP host CLI list in docs/GUIDE.md', () => {
  it('matches every host registered in src/surfaces/mcp/installer.ts', () => {
    expect(guideHostIds().sort()).toEqual(installerHostIds().sort())
  })
})
