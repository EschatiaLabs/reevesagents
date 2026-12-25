// Ended-run cleanup commands: delete-run, history, delete-history.

import type { Command } from 'commander'
import { archiveAndRemoveRun, listRunHistory, listStoredRuns, deleteRunHistory } from '../../core/runs.js'
import type { RunHistoryStatus, RunRecord } from '../../core/types.js'
import { providerDisplayName } from '../../utils/display.js'
import { parseIntegerOption, requireDestructiveConfirmation, requireId } from './helpers.js'

const HISTORY_STATUSES: readonly RunHistoryStatus[] = ['ended', 'stale']

// Text mode prints the first eight characters of a run id, so accept an exact id or
// a unique prefix of one. Resolve against every stored run, since listRuns leaves
// out the ended runs this command deletes.
function resolveStoredRun(id: string): RunRecord {
  requireId(id, 'a run id')
  const runs = listStoredRuns()
  const exact = runs.find(run => run.id === id)
  if (exact) return exact
  const matches = runs.filter(run => run.id.startsWith(id))
  if (matches.length > 1) throw new Error(`ambiguous run id: ${matches.map(run => run.id).join(', ')}`)
  if (matches.length === 1) return matches[0]!
  throw new Error(`Run not found: ${id}`)
}

export function registerDeleteRun(program: Command): void {
  program
    .command('delete-run <run-id>')
    .description('delete an ended run')
    .option('-y, --yes', 'confirm delete')
    .option('--json', 'output JSON')
    .action((id, opts) => {
      try {
        requireDestructiveConfirmation(opts, 'delete run')
        const run = resolveStoredRun(id)
        if (run.status !== 'ended' && run.ended_at === null) throw new Error('Stop run before deleting it')
        const record = archiveAndRemoveRun(run.id, 'ended')
        if (opts.json) {
          console.log(JSON.stringify(record, null, 2))
          return
        }
        console.log(`deleted ${run.id.slice(0, 8)}  ${run.name}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerHistory(program: Command): void {
  program
    .command('history')
    .description('list archived run history')
    .option('--status <status>', `only records with this status (${HISTORY_STATUSES.join(', ')})`)
    .option('--limit <n>', 'show at most this many of the newest records')
    .option('--json', 'output JSON array')
    .action((opts: { status?: string, limit?: string, json?: boolean }) => {
      if (opts.status !== undefined && !(HISTORY_STATUSES as readonly string[]).includes(opts.status)) {
        console.error(`--status must be one of: ${HISTORY_STATUSES.join(', ')}, got "${opts.status}"`)
        process.exit(1)
      }
      const limit = opts.limit === undefined ? undefined : parseIntegerOption(opts.limit, '--limit', 1)
      let records = listRunHistory()
      if (opts.status !== undefined) records = records.filter(record => record.status === opts.status)
      if (limit !== undefined) records = records.slice(0, limit)
      if (opts.json) {
        console.log(JSON.stringify(records, null, 2))
        return
      }
      if (records.length === 0) {
        console.log('no history')
        return
      }
      for (const record of records) {
        const provider = record.root_provider ? providerDisplayName(record.root_provider) : '-'
        console.log(`${record.id.slice(0, 8)}  ${record.status.padEnd(5)}  ${provider.padEnd(14)}  ${String(record.agent_count).padStart(2)} agents  ${record.name}  ${record.working_dir}`)
      }
    })
}

export function registerDeleteHistory(program: Command): void {
  program
    .command('delete-history <id>')
    .description('delete one run history record')
    .option('-y, --yes', 'confirm delete')
    .option('--json', 'output JSON')
    .action((id, opts) => {
      try {
        requireDestructiveConfirmation(opts, 'delete history record')
        requireId(id, 'a history id')
        const history = listRunHistory()
        const exact = history.find(record => record.id === id)
        let target = exact
        if (!exact) {
          const matches = history.filter(record => record.id.startsWith(id))
          if (matches.length === 1) {
            target = matches[0]
          } else if (matches.length > 1) {
            throw new Error(`ambiguous history id: ${matches.map(record => record.id).join(', ')}`)
          }
        }
        if (!target) throw new Error(`history record not found: ${id}`)
        deleteRunHistory(target.id)
        if (opts.json) {
          console.log(JSON.stringify(target, null, 2))
          return
        }
        console.log(`deleted history ${target.id.slice(0, 8)}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}
