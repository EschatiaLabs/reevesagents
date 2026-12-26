// Approval workflow commands: approvals, approve, deny.

import type { Command } from 'commander'
import { listRunApprovals, resolveRunApproval, type ApprovalRisk, type ApprovalStatus } from '../../core/approvals.js'
import { resolveRun } from './helpers.js'

const APPROVAL_STATUSES: readonly ApprovalStatus[] = ['pending', 'approved', 'denied', 'expired']
const APPROVAL_RISKS: readonly ApprovalRisk[] = ['low', 'medium', 'high']

export function registerApprovals(program: Command): void {
  program
    .command('approvals')
    .description('list approvals (pending by default)')
    .option('--run <run-id>', 'only approvals of this run (id, prefix or name)')
    .option('--status <status>', `filter by status (${APPROVAL_STATUSES.join(', ')})`, 'pending')
    .option('--risk <risk>', `filter by risk (${APPROVAL_RISKS.join(', ')})`)
    .option('--json', 'output JSON array')
    .action((opts: { run?: string, status?: string, risk?: string, json?: boolean }) => {
      const status = opts.status ?? 'pending'
      if (!APPROVAL_STATUSES.includes(status as ApprovalStatus)) {
        console.error(`--status must be one of ${APPROVAL_STATUSES.join(', ')}, got "${status}"`)
        process.exit(1)
      }
      if (opts.risk !== undefined && !APPROVAL_RISKS.includes(opts.risk as ApprovalRisk)) {
        console.error(`--risk must be one of ${APPROVAL_RISKS.join(', ')}, got "${opts.risk}"`)
        process.exit(1)
      }
      let runId: string | undefined
      if (opts.run !== undefined) {
        try {
          runId = resolveRun(opts.run).id
        } catch (err) {
          console.error(err instanceof Error ? err.message : String(err))
          process.exit(1)
        }
      }
      const approvals = listRunApprovals(runId, status as ApprovalStatus, opts.risk as ApprovalRisk | undefined)
      if (opts.json) {
        console.log(JSON.stringify(approvals, null, 2))
        return
      }
      if (approvals.length === 0) {
        console.log(`no ${status} approvals`)
        return
      }
      for (const approval of approvals) {
        console.log(`${approval.id.slice(0, 8)}  ${approval.risk.padEnd(6)}  ${approval.action.padEnd(16)}  ${approval.summary}`)
      }
    })
}

function resolveApprovalCommand(
  id: string,
  decision: 'approved' | 'denied',
  note: string | undefined,
  opts: { json?: boolean },
): void {
  try {
    const resolved = resolveRunApproval(id, decision, note ?? '')
    if (opts.json) {
      console.log(JSON.stringify(resolved, null, 2))
      return
    }
    console.log(`${resolved.status} ${resolved.id.slice(0, 8)}  ${resolved.action}`)
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  }
}

export function registerApprove(program: Command): void {
  program
    .command('approve <approval-id> [note]')
    .description('approve a pending approval')
    .option('--json', 'output JSON')
    .action((id: string, note: string | undefined, opts: { json?: boolean }) => {
      resolveApprovalCommand(id, 'approved', note, opts)
    })
}

export function registerDeny(program: Command): void {
  program
    .command('deny <approval-id> [note]')
    .description('deny a pending approval')
    .option('--json', 'output JSON')
    .action((id: string, note: string | undefined, opts: { json?: boolean }) => {
      resolveApprovalCommand(id, 'denied', note, opts)
    })
}
