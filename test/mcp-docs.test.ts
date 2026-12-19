import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { MCP_TOOLS, CORE_TOOL_NAMES } from '../src/surfaces/mcp/server.js'
import { CONFIG_FIELDS } from '../src/core/config.js'

describe('docs/mcp.md', () => {
  const doc = readFileSync(join(process.cwd(), 'docs', 'mcp.md'), 'utf-8')

  it('mentions every advertised MCP tool', () => {
    const missing = MCP_TOOLS.map(t => t.name).filter(name => !doc.includes(`\`${name}\``))
    expect(missing).toEqual([])
  })

  it('reports the advertised tool count and serialized definition sizes', () => {
    const count = MCP_TOOLS.length.toLocaleString('en-US')
    const fullSize = JSON.stringify(MCP_TOOLS).length.toLocaleString('en-US')
    const coreNames = new Set<string>(CORE_TOOL_NAMES)
    const coreSize = JSON.stringify(MCP_TOOLS.filter(tool => coreNames.has(tool.name))).length.toLocaleString('en-US')
    expect(doc).toContain(`loads all ${count} tool definitions`)
    expect(doc).toContain(`(${coreSize} characters of`)
    expect(doc).toContain(`instead of ${fullSize})`)
  })

  it('documents the list_notifications before cursor', () => {
    const line = doc.split('\n').find(l => l.includes('`list_notifications`'))
    expect(line).toBeDefined()
    expect(line).toContain('`before`')
  })

  it('names every editable config field', () => {
    const missing = CONFIG_FIELDS.map(field => field.key).filter(key => !doc.includes(`\`${key}\``))
    expect(missing).toEqual([])
  })
})
