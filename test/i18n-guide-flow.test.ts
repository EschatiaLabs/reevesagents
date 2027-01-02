// Issue #848: the nine translated user guides must document the dev-review-fix flow,
// plan workflow, incidents, notification journal, escalation approval, run card badges,
// and saved preset inspection, keeping CLI commands, file paths and machine tokens in English.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const docsDir = join(process.cwd(), 'docs')

const EXPECTED_GUIDES = [
  'GUIDE.ar.md',
  'GUIDE.de.md',
  'GUIDE.es.md',
  'GUIDE.fr.md',
  'GUIDE.it.md',
  'GUIDE.pt.md',
  'GUIDE.ru.md',
  'GUIDE.tr.md',
  'GUIDE.zh-Hans.md',
]

const REQUIRED_TOKENS = [
  // Flow commands
  'flow start',
  'flow status',
  'flow tick',
  'flow add-spec',
  'flow drop-spec',
  'flow pause',
  'flow resume',
  'flow stop',
  'flow notes',
  'flow logs',
  'flow incidents list',
  'flow plan import',
  'flow plan attach',
  'flow plan status',
  'flow plan next',
  'flow plan set',
  'flow release-round',
  // Notifications and preset commands
  'notifications list',
  'notifications read',
  'show-preset',
  // Machine tokens kept in English
  'VERDICT: ACCEPT|CHANGES_REQUESTED',
  'BLOCKER|MAJOR|MINOR',
  'file:line',
  'no findings',
  // Run card badges
  'flow: review (2/6)',
  'flow: escalated',
  'flow: plan 1/3',
  'flow: done 3/3',
  'flow: needs attention',
  'flow: paused (1/3)',
  'flow: closed',
  // Paths, config keys, and machine reasons
  '~/.reeves/flows/',
  '~/.reeves/notifications.jsonl',
  'docs/implementation-plan.md',
  'docs/briefs/',
  'REEVES_REGISTRY',
  'agent_pulse_ms',
  'reeves-flow-tick.timer',
  'review_timeout',
  'rounds_exhausted',
  'review_unsubstantiated',
  'composer_dirty',
  'target_not_ready',
  'dispatch_unconfirmed',
  'question_unanswered',
]

describe('translated guide flow documentation', () => {
  it('covers all nine translated guide files', () => {
    const files = readdirSync(docsDir)
      .filter((name) => /^GUIDE\..+\.md$/.test(name))
      .sort()
    expect(files).toEqual(EXPECTED_GUIDES)
  })

  it.each(EXPECTED_GUIDES)('%s documents flow commands, escalation, badges and English tokens', (file) => {
    const text = readFileSync(join(docsDir, file), 'utf-8')
    const missing = REQUIRED_TOKENS.filter((token) => !text.includes(token))
    expect(missing, `${file} is missing required flow tokens`).toEqual([])

    const approvalsIdx = text.indexOf('reevesagents approvals')
    const flowStartIdx = text.indexOf('flow start')
    const notificationsIdx = text.indexOf('notifications list')
    const showPresetIdx = text.indexOf('show-preset')
    const mcpIdx = text.indexOf('(mcp.md)')

    expect(approvalsIdx, `${file} is missing everyday approvals section`).toBeGreaterThan(-1)
    expect(flowStartIdx, `${file} should place flow section after everyday tasks`).toBeGreaterThan(approvalsIdx)
    expect(notificationsIdx, `${file} should place notifications after flow start`).toBeGreaterThan(flowStartIdx)
    expect(showPresetIdx, `${file} should place show-preset after notifications`).toBeGreaterThan(notificationsIdx)
    expect(mcpIdx, `${file} should keep show-preset before final links`).toBeGreaterThan(showPresetIdx)
  })
})
