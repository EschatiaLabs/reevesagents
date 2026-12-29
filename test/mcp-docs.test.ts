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

  it('documents the dev stall fields and their defaults in the flow_start signature', () => {
    const signature = doc.split('\n').find(l => l.startsWith('### `flow_start {'))
    expect(signature).toBeDefined()
    expect(signature).toContain('dev_timeout_sec?')
    expect(signature).toContain('dev_stall_max_attempts?')
    const devSection = doc.slice(doc.indexOf('### `flow_start {'), doc.indexOf('### `flow_status {'))
    expect(devSection).toMatch(/`dev_timeout_sec`[\s\S]*?default `900`/)
    expect(devSection).toMatch(/`dev_stall_max_attempts`[\s\S]*?default `2`/)
    expect(devSection).toMatch(/re-nudge/i)
  })

  it('explains per-item max_rounds and flow-wide max_total_rounds for plan flows', () => {
    const budgetLine = doc.split('\n').find(l => l.includes('`rounds` / `max_rounds`'))
    expect(budgetLine).toBeDefined()
    expect(doc.slice(doc.indexOf(budgetLine!), doc.indexOf('### `flow_add_spec'))).toMatch(/`max_total_rounds`[\s\S]*?flow-wide fuse/)
    expect(doc.slice(doc.indexOf(budgetLine!), doc.indexOf('### `flow_add_spec'))).toMatch(/Without a plan[\s\S]*?cumulative/)
  })
})
