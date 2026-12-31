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

  it('documents the flow_start dev stall fields with their defaults', () => {
    const signature = doc.split('\n').find(l => l.startsWith('### `flow_start'))
    expect(signature).toContain('dev_timeout_sec?')
    expect(signature).toContain('dev_stall_max_attempts?')
    expect(doc).toContain('- `dev_timeout_sec` (default 900)')
    expect(doc).toContain('- `dev_stall_max_attempts` (default 2)')
  })

  it('explains the flow round budgets with and without a plan', () => {
    const budget = doc.slice(doc.indexOf('- `rounds` / `max_rounds`'), doc.indexOf('- `claim.head`')).replace(/\s+/g, ' ')
    expect(budget).toContain('Without a plan, it is the budget of the whole flow')
    expect(budget).toContain('With a plan, it is the budget of one item')
    expect(budget).toContain('The whole flow is limited by `max_total_rounds` (default `4 × max_rounds`, at most 100)')
  })

  it('names every editable config field', () => {
    const missing = CONFIG_FIELDS.map(field => field.key).filter(key => !doc.includes(`\`${key}\``))
    expect(missing).toEqual([])
  })
})
