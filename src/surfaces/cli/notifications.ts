// `notifications list` and `notifications read`: the journal without a browser.
//
// The Web UI is the primary surface (block 15), but a supervisor script and a human on a broken dashboard need the
// same data from the terminal — and the same watermark, or "read" would mean two different things depending on
// which surface looked last.

import type { Command } from 'commander'
import {
  NOTIFICATION_KINDS, NOTIFICATION_SEVERITIES, NotificationError, markNotificationsRead, notificationSummary,
  readNotifications, type NotificationKind, type NotificationSeverity,
} from '../../core/notifications.js'
import { parseIntegerOption } from './helpers.js'

function collectOption(value: string, previous: string[] = []): string[] {
  return [...previous, value]
}

function parseEnumFilter<T extends string>(
  values: readonly string[] | undefined,
  allowed: readonly T[],
  optionName: string,
): T[] | undefined {
  if (!values || values.length === 0) return undefined
  for (const value of values) {
    if (!allowed.includes(value as T)) {
      throw new NotificationError(`unknown ${optionName} "${value}"; expected one of: ${allowed.join(', ')}`)
    }
  }
  return values as T[]
}

function fail(err: unknown): never {
  if (err instanceof NotificationError) {
    console.error(err.message)
    process.exit(err.code === 'unavailable' ? 2 : 1)
  }
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
}

function severityTag(severity: string): string {
  return severity === 'error' ? 'ERR ' : severity === 'warn' ? 'WARN' : 'info'
}

export function registerNotifications(program: Command): void {
  const notifications = program
    .command('notifications')
    .description('the notification journal: what happened while you were away')

  notifications
    .command('list')
    .description('recent events, newest first')
    .option('--run <id>', 'only events of this run')
    .option('--unread', 'only events newer than the read watermark')
    .option('--kind <kind>', 'only events of this kind (repeatable)', collectOption)
    .option('--severity <level>', `only events of this severity (${NOTIFICATION_SEVERITIES.join(', ')}; repeatable)`, collectOption)
    .option('--limit <n>', 'how many to print (default 20)')
    .option('--before <seq>', 'only events older than this seq (exclusive), for the next page')
    .option('--json', 'output JSON')
    .action((opts: {
      run?: string
      unread?: boolean
      kind?: string[]
      severity?: string[]
      limit?: string
      before?: string
      json?: boolean
    }) => {
      try {
        const limit = opts.limit === undefined ? 20 : parseIntegerOption(opts.limit, '--limit', 1)
        const before = opts.before === undefined ? undefined : parseIntegerOption(opts.before, '--before', 1)
        const kind = parseEnumFilter<NotificationKind>(opts.kind, NOTIFICATION_KINDS, '--kind')
        const severity = parseEnumFilter<NotificationSeverity>(opts.severity, NOTIFICATION_SEVERITIES, '--severity')
        const result = readNotifications({
          run: opts.run,
          unread: opts.unread === true,
          kind,
          severity,
          limit,
          before,
        })
        if (opts.json) {
          console.log(JSON.stringify(result, null, 2))
          return
        }
        if (result.events.length === 0) {
          console.log('(no notifications)')
          return
        }
        for (const event of result.events) {
          const where = event.run_name || event.run_id || '—'
          const who = event.agent_nickname || event.agent_id
          const unread = event.seq > result.read_seq ? '*' : ' '
          console.log(`${unread} ${String(event.seq).padStart(4)}  ${event.received_at}  ${severityTag(event.severity)}  ${event.kind.padEnd(18)} ${where}${who ? ` / ${who}` : ''}  ${event.title}`)
        }
        console.log(`\n${result.total} event${result.total === 1 ? '' : 's'} · unread ${result.unread} · latest seq ${result.latest_seq}`)
      } catch (err) {
        fail(err)
      }
    })

  notifications
    .command('read')
    .description('mark events read up to --seq (default: everything), monotonic')
    .option('--seq <n>', 'the highest seq to mark read')
    .option('--json', 'output JSON')
    .action((opts: { seq?: string, json?: boolean }) => {
      try {
        if (opts.seq !== undefined && !/^[0-9]+$/.test(opts.seq)) {
          throw new NotificationError('Invalid --seq value "' + opts.seq + '": expected a non-negative integer.')
        }
        const seq = opts.seq === undefined ? undefined : Number.parseInt(opts.seq, 10)
        const result = markNotificationsRead(seq)
        if (opts.json) {
          console.log(JSON.stringify({ ...result, summary: notificationSummary() }, null, 2))
          return
        }
        console.log(result.changed ? `read up to ${result.read_seq}` : `already read up to ${result.read_seq}`)
      } catch (err) {
        fail(err)
      }
    })
}
