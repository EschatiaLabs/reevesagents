// Shared CLI helpers: id resolution with prefix/name matching, and the
// destructive-action confirmation gate. Used across the command files.

import { listAgents, listRuns } from '../../core/runs.js'
import type { AgentRecord, RunRecord } from '../../core/types.js'

export class AmbiguousRunIdError extends Error {
  readonly matchedByName: boolean

  constructor(message: string, matchedByName = false) {
    super(message)
    this.matchedByName = matchedByName
  }
}

// Every id starts with an empty prefix, so an unset shell variable (`stop "$RUN" --yes`)
// would match the only record there is.
export function requireId(id: string, label: string): void {
  if (id.trim() === '') throw new Error(`${label} is required`)
}

export function resolveRun(id: string): RunRecord {
  requireId(id, 'a run id')
  const runs = listRuns()
  const exactId = runs.find(run => run.id === id)
  if (exactId) return exactId
  const names = runs.filter(run => run.name === id)
  const matches = names.length > 0 ? names : runs.filter(run => run.id.startsWith(id) || run.name.startsWith(id))
  if (matches.length === 1) return matches[0]!
  if (matches.length > 1) {
    throw new AmbiguousRunIdError(`ambiguous run id: ${matches.map(run => run.id).join(', ')}`, names.length > 0)
  }
  throw new Error(`run not found: ${id}`)
}

function uniqueAgentMatch(matches: AgentRecord[]): AgentRecord | undefined {
  if (matches.length > 1) throw new Error(`ambiguous agent id: ${matches.map(agent => agent.id).join(', ')}`)
  return matches[0]
}

export function resolveExactAgent(id: string, agents = listAgents()): AgentRecord | undefined {
  const exactId = agents.find(agent => agent.id === id)
  if (exactId) return exactId
  return uniqueAgentMatch(agents.filter(agent => agent.nickname === id))
}

export function resolveAgent(id: string): AgentRecord {
  requireId(id, 'an agent id')
  const agents = listAgents()
  const exact = resolveExactAgent(id, agents)
  if (exact) return exact
  const match = uniqueAgentMatch(agents.filter(agent => agent.id.startsWith(id) || agent.nickname.startsWith(id)))
  if (match) return match
  throw new Error(`agent not found: ${id}`)
}

function destructiveAllowed(opts: { yes?: boolean }): boolean {
  return opts.yes === true || process.env.ALLOW_DESTRUCTIVE === '1'
}

export function requireDestructiveConfirmation(opts: { yes?: boolean }, command: string): void {
  if (destructiveAllowed(opts)) return
  throw new Error(`refusing to ${command} without --yes or ALLOW_DESTRUCTIVE=1`)
}

// Option values that name a count or a duration must be complete base-10 integers:
// `Number.parseInt` reads leading digits (`5m`, `5x`) and silently drops the rest.
// Anything that is not a whole number >= minimum is a usage error and exits 1 before any work.
export function parseIntegerOption(raw: string | undefined, optionName: string, minimum: number): number {
  const value = raw ?? ''
  if (!/^[0-9]+$/.test(value)) {
    console.error(`${optionName} must be a whole number, got "${value}"`)
    process.exit(1)
  }
  const parsed = Number(value)
  if (parsed < minimum) {
    console.error(`${optionName} must be at least ${minimum}, got "${value}"`)
    process.exit(1)
  }
  return parsed
}
