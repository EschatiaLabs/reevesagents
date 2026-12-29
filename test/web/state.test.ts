import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { archiveAndRemoveRun, writeRun, writeAgent } from '../../src/core/runs.js'
import { createFlowState } from '../../src/core/flow.js'
import { saveFlow } from '../../src/core/flow-store.js'
import { reconcileFlowIncidents } from '../../src/core/flow-incidents.js'
import { usageText, type UsageHold } from '../../src/core/codex-reserve.js'
import type { FlowDecision, FlowObservations, FlowState } from '../../src/core/flow.js'
import { buildWebState, listWebProviders } from '../../src/surfaces/webui/state.js'
import { PROVIDERS } from '../../src/core/providers.js'
import { multiplexerText, providerColor, providerDisplayName } from '../../src/utils/display.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'

let tmpDir: string

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'reeves-web-state-'))
  process.env.REEVES_REGISTRY = tmpDir
})

afterEach(() => {
  delete process.env.REEVES_REGISTRY
  rmSync(tmpDir, { recursive: true, force: true })
})

function makeRun(id: string): RunRecord {
  return {
    id,
    name: `run-${id}`,
    status: 'running',
    tmux_session: `reeves_${id}`,
    reeves_window_id: '@0',
    reeves_pane_id: '%0',
    root_agent_id: `${id}-root`,
    working_dir: '/tmp/work',
    preset_name: null,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
}

function makeAgent(id: string, runId: string, overrides: Partial<AgentRecord> = {}): AgentRecord {
  return {
    id,
    run_id: runId,
    nickname: id,
    provider: 'cc',
    model: '',
    role: 'worker',
    working_dir: '/tmp/work',
    task: '',
    task_status: 'queued',
    task_note: '',
    tmux_session: `reeves_${runId}`,
    tmux_window_id: '@1',
    tmux_pane_id: '%1',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: 0,
    started_at: '2026-01-01T00:00:01.000Z',
    ended_at: null,
    ...overrides,
  }
}

describe('buildWebState', () => {
  it('returns no runs on empty state', () => {
    expect(buildWebState()).toEqual({ runs: [], history: [], approvals: [] })
  })

  it('shows the oldest pending approval of an agent on its tile', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1'))
    const dir = join(tmpDir, 'runs', 'r1', 'approvals')
    mkdirSync(dir, { recursive: true })
    for (const [id, action, requested_at] of [
      ['a1', 'deploy', '2026-01-01T00:01:00.000Z'],
      ['a2', 'publish', '2026-01-01T00:05:00.000Z'],
    ] as const) {
      writeFileSync(join(dir, `${id}.json`), JSON.stringify({
        id, run_id: 'r1', agent_id: 'planner', action, summary: action, details: {}, risk: 'medium', status: 'pending', requested_at,
      }))
    }

    const tile = buildWebState({ liveTmuxTarget: () => true }).runs[0]!.terminals[0]!
    expect(tile.attention).toEqual({ reason: 'approval', detail: 'deploy', since: '2026-01-01T00:01:00.000Z', source: 'approval' })
  })

  it('groups terminals under their run with monogram and provider color', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { provider: 'cc', role: 'root', model: 'opus' }))
    writeAgent(makeAgent('worker', 'r1', { provider: 'codex', task_status: 'working' }))

    const state = buildWebState({ liveTmuxTarget: () => true })
    expect(state.runs).toHaveLength(1)

    const run = state.runs[0]!
    expect(run.id).toBe('r1')
    expect(run.name).toBe('run-r1')
    expect(run.canStop).toBe(true)
    expect(run.canDelete).toBe(false)
    expect(run.terminals).toHaveLength(2)

    const planner = run.terminals.find(t => t.nickname === 'planner')!
    expect(planner.monogram).toBe('PL')
    expect(planner.color).toBe(providerColor('cc'))
    expect(planner.provider_label).toBe('Claude Code')
    expect(planner.role).toBe('root')
    expect(planner.status).toBe('queued')
    expect(planner.model).toBe('opus')
    expect(planner.canAttach).toBe(true)
    expect(planner.canKill).toBe(true)
    expect(planner.canDelete).toBe(false)

    const worker = run.terminals.find(t => t.nickname === 'worker')!
    expect(worker.color).toBe(providerColor('codex'))
    expect(worker.status).toBe('working')
  })

  it('reports ended terminals as ended regardless of task status', () => {
    writeRun(makeRun('r2'))
    writeAgent(makeAgent('gone', 'r2', { task_status: 'working', ended_at: '2026-01-01T01:00:00.000Z' }))

    const term = buildWebState({ liveTmuxTarget: () => true }).runs[0]!.terminals[0]!
    expect(term.status).toBe('ended')
    expect(term.canAttach).toBe(false)
    expect(term.canKill).toBe(false)
    expect(term.canDelete).toBe(true)
  })

  it('does not offer attach or kill actions for stale tmux targets', () => {
    writeRun(makeRun('stale'))
    writeAgent(makeAgent('worker', 'stale', { task_status: 'working' }))

    const run = buildWebState({ liveTmuxTarget: () => false }).runs[0]!
    const term = run.terminals[0]!

    expect(run.status).toBe('stale')
    expect(term.canAttach).toBe(false)
    expect(term.canKill).toBe(false)
    expect(term.canDelete).toBe(false)
    expect(term.disabledReason).toBe(multiplexerText('run tmux session is unavailable'))
  })

  it('uses winmux wording on native Windows and tmux wording elsewhere for stale runs and missing windows', () => {
    writeRun(makeRun('stale'))
    writeAgent(makeAgent('worker', 'stale', { task_status: 'working' }))
    writeRun(makeRun('live'))
    writeAgent(makeAgent('nowin', 'live', { tmux_window_id: '' }))
    writeAgent(makeAgent('headless', 'live', { headless: true, tmux_window_id: '' }))

    const winState = buildWebState({ liveTmuxTarget: run => run.id === 'live', language: 'en', platform: 'win32' })
    const linuxState = buildWebState({ liveTmuxTarget: run => run.id === 'live', language: 'en', platform: 'linux' })

    expect(winState.runs.find(r => r.id === 'stale')!.terminals[0]!.disabledReason).toBe('run winmux session is unavailable')
    expect(linuxState.runs.find(r => r.id === 'stale')!.terminals[0]!.disabledReason).toBe('run tmux session is unavailable')

    const winLive = winState.runs.find(r => r.id === 'live')!.terminals
    const linuxLive = linuxState.runs.find(r => r.id === 'live')!.terminals
    expect(winLive.find(t => t.id === 'nowin')!.disabledReason).toBe('agent has no winmux window')
    expect(winLive.find(t => t.id === 'headless')!.disabledReason).toBe('agent has no winmux window')
    expect(linuxLive.find(t => t.id === 'nowin')!.disabledReason).toBe('agent has no tmux window')
    expect(linuxLive.find(t => t.id === 'headless')!.disabledReason).toBe('agent has no tmux window')
  })

  it('translates localized disabled reasons before applying winmux substitution', () => {
    writeRun(makeRun('stale'))
    writeAgent(makeAgent('worker', 'stale', { task_status: 'working' }))
    writeRun(makeRun('live'))
    writeAgent(makeAgent('nowin', 'live', { tmux_window_id: '' }))

    const trWin = buildWebState({ liveTmuxTarget: run => run.id === 'live', language: 'tr', platform: 'win32' })
    const trLinux = buildWebState({ liveTmuxTarget: run => run.id === 'live', language: 'tr', platform: 'linux' })

    expect(trWin.runs.find(r => r.id === 'stale')!.terminals[0]!.disabledReason).toBe('run winmux oturumu kullanılamıyor')
    expect(trWin.runs.find(r => r.id === 'live')!.terminals[0]!.disabledReason).toBe("agent'ın winmux penceresi yok")
    expect(trLinux.runs.find(r => r.id === 'stale')!.terminals[0]!.disabledReason).toBe('run tmux oturumu kullanılamıyor')
    expect(trLinux.runs.find(r => r.id === 'live')!.terminals[0]!.disabledReason).toBe("agent'ın tmux penceresi yok")
  })

  it('excludes ended run records from active web runs', () => {
    writeRun(makeRun('active'))
    writeAgent(makeAgent('root', 'active', { role: 'root' }))
    writeRun({ ...makeRun('ended'), status: 'ended', ended_at: '2026-01-01T01:00:00.000Z' })
    writeAgent(makeAgent('ended-root', 'ended', { role: 'root', ended_at: '2026-01-01T01:00:00.000Z' }))

    expect(buildWebState({ liveTmuxTarget: () => true }).runs.map(run => run.id)).toEqual(['active'])
  })

  it('includes shared simple history records', () => {
    writeRun(makeRun('old'))
    writeAgent(makeAgent('root', 'old', { role: 'root', provider: 'codex' }))
    archiveAndRemoveRun('old', 'ended')

    const state = buildWebState({ liveTmuxTarget: () => true })
    expect(state.runs).toEqual([])
    expect(state.history).toHaveLength(1)
    expect(state.history[0]).toMatchObject({
      id: 'old',
      name: 'run-old',
      status: 'ended',
      working_dir: '/tmp/work',
      agent_count: 1,
      root_provider: 'codex',
      root_provider_label: 'Codex CLI',
    })
  })
})

describe('listWebProviders', () => {
  it('lists every provider with availability and color', () => {
    const list = listWebProviders()
    expect(list).toHaveLength(PROVIDERS.length)
    expect(list.map(p => p.id).sort()).toEqual([...PROVIDERS].sort())
    for (const p of list) {
      expect(typeof p.available).toBe('boolean')
      expect(p.name).toBe(providerDisplayName(p.id))
      expect(p.color).toBe(providerColor(p.id))
    }
  })
})

describe('web flow badge', () => {
  function seedFlow(overrides: { state?: 'idle' | 'reviewing' | 'fixing' | 'escalated' | 'done', rounds?: number, review_started_at?: number | null, pending?: FlowState['pending'] } = {}): void {
    const flow = {
      ...createFlowState({
        run_id: 'r1',
        repo: '/tmp/work',
        roles: { dev: 'dev-1', review: 'rev-1' },
        head: 'abc1234',
        at: '2026-01-01T00:00:00.000Z',
      }),
      ...overrides,
    }
    saveFlow(flow, { root: tmpDir })
  }

  it('exposes open incidents with age and owner and summarizes them in the badge', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    seedFlow()
    const flow = createFlowState({ run_id: 'r1', repo: '/tmp/work', roles: { dev: 'dev-1', review: 'rev-1' }, head: 'abc1234', at: '2026-01-01T00:00:00.000Z' })
    const now = Date.parse('2026-01-01T00:00:10.000Z')
    const observations: FlowObservations = { now, head: 'abc1234', tree_clean: true, dev_pane: 'idle', review_pane: 'idle', verdict: null, verdict_count: 0 }
    const decision = { kind: 'none', reason: 'future_hold', next_state: 'idle', next_rounds: 0,
      next_claim: flow.claim, next_review_started_at: null } as unknown as FlowDecision
    reconcileFlowIncidents(flow, observations, decision, { root: tmpDir, now })

    const run = buildWebState({ liveTmuxTarget: () => true, language: 'en', now }).runs[0]!
    expect(run.incidents).toMatchObject([{ kind: 'unknown_hold', owner: 'orchestrator', status: 'open', age_ms: 0 }])
    expect(run.flow?.attention).toBe('incident')
    expect(run.flow?.attention_label).toBe('flow incidents: 1 open, 0 blockers · orchestrator')
  })

  it('renders the same label the TUI shows, from the shared helper', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    seedFlow({ state: 'reviewing', rounds: 2 })

    const flow = buildWebState({ liveTmuxTarget: () => true, language: 'en' }).runs[0]!.flow
    expect(flow).toMatchObject({
      status: 'reviewing',
      rounds: 2,
      max_rounds: 6,
      label: 'flow: review (2/6)',
      attention: null,
      attention_label: null,
    })
  })

  it('names the task in work on the card of a spec-only flow, with the plan absent', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    // A flow driven from the flat queue: no plan document, two briefs, the first one dispatched.
    const flow = {
      ...createFlowState({
        run_id: 'r1', repo: '/tmp/work', roles: { dev: 'dev-1', review: 'rev-1' }, head: 'abc1234',
        at: '2026-01-01T00:00:00.000Z',
        specs: [
          { id: 'UI-1', title: 'first', goal: 'g', requirements: [], checks: [], report: [] },
          { id: 'UI-2', title: 'second', goal: 'g', requirements: [], checks: [], report: [] },
        ],
      }),
      dispatched_specs: ['UI-1'],
      log: [{ at: '2026-01-01T00:01:00.000Z', event: 'dispatch_spec', detail: 'spec_dispatched UI-1' }],
    }
    saveFlow(flow, { root: tmpDir })

    const view = buildWebState({ liveTmuxTarget: () => true, language: 'en', now: Date.parse('2026-01-01T00:02:00.000Z') }).runs[0]!.flow!
    expect(view.label).toBe('in work: UI-1')
    expect(view.detail).toBe('dev: dev-1')
    // The row count is what the run card uses to draw the icon: a spec-only flow has work, so the tab is reachable.
    expect(view.work_total).toBe(2)
    // Nothing to show as a separate plan segment — there is no plan document.
    expect(view.plan).toBeNull()
    expect(view.plan_label).toBeNull()
  })

  it('carries no badge for a run without a flow', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    expect(buildWebState({ liveTmuxTarget: () => true }).runs[0]!.flow).toBeNull()
  })

  it('marks escalated and an overdue review as attention, in the requested language', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    seedFlow({ state: 'escalated', rounds: 6 })

    const escalated = buildWebState({ liveTmuxTarget: () => true, language: 'en' }).runs[0]!.flow!
    expect(escalated.attention).toBe('escalated')
    // The label now says what the reader has to do, not which state the file is in; the tone carries the colour.
    expect(escalated.label).toBe('flow: needs attention')
    expect(escalated.tone).toBe('attention')
    expect(escalated.attention_label).toBe('rounds spent')

    const russian = buildWebState({ liveTmuxTarget: () => true, language: 'ru' }).runs[0]!.flow!
    expect(russian.label).toBe('поток: нужно внимание')
    expect(russian.attention_label).toBe('раунды израсходованы')

    seedFlow({ state: 'reviewing', rounds: 1, review_started_at: Date.now() - 1_000_000 })
    const overdue = buildWebState({ liveTmuxTarget: () => true, language: 'en' }).runs[0]!.flow!
    expect(overdue.attention).toBe('review_timeout')
    expect(overdue.review_overdue).toBe(true)
    expect(overdue.attention_label).toBe('review timed out')
  })

  it('translates a Codex usage hold and keeps English as it was', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    const checked = Date.parse('2026-01-01T00:00:00.000Z')
    const reset = Date.parse('2026-01-01T05:00:00.000Z')
    const card = (language: 'en' | 'de', usage_hold?: UsageHold) => {
      seedFlow({ state: 'reviewing', rounds: 2, pending: usage_hold
        ? { op_id: 'op', kind: 'request_review', target: 'review', head: null, spec_id: null, at: checked, usage_hold }
        : null })
      return buildWebState({ liveTmuxTarget: () => true, language, now: checked }).runs[0]!.flow!
    }
    const unknown: UsageHold = { reason: 'unknown', remaining: null, reset: null, checked, reserve: 10 }
    const reserve: UsageHold = { reason: 'reserve', remaining: 5, reset, checked, reserve: 10 }

    expect(card('en', unknown)).toMatchObject({ label: 'Codex · usage unknown', detail: usageText(unknown) })
    expect(card('en', reserve)).toMatchObject({ label: 'Codex · 5% left · held', detail: usageText(reserve) })
    expect(card('de', unknown)).toMatchObject({
      label: 'Codex · Nutzung unbekannt',
      detail: 'Codex · Nutzung unbekannt · geprüft 2026-01-01T00:00:00.000Z',
    })
    expect(card('de', reserve)).toMatchObject({
      label: 'Codex · 5% übrig · zurückgehalten',
      detail: 'Codex · 5% übrig (Reserve 10%) · Zurücksetzung 2026-01-01T05:00:00.000Z · geprüft 2026-01-01T00:00:00.000Z',
    })
    for (const hold of [unknown, reserve]) {
      const { label, detail } = card('de', hold)
      expect(`${label} ${detail}`).not.toMatch(/usage unknown|% left|\bheld\b|\bresets\b|\bchecked\b|\{\{/)
    }
    expect(card('de')).toMatchObject({ label: 'Flow: Review (2/6)', detail: null })
  })

  it('is derived on every snapshot and never written into the run record', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('planner', 'r1', { role: 'root' }))
    const runPath = join(tmpDir, 'runs', 'r1', 'run.json')
    const before = readFileSync(runPath, 'utf8')

    seedFlow({ state: 'escalated', rounds: 6 })
    expect(buildWebState({ liveTmuxTarget: () => true }).runs[0]!.flow!.attention).toBe('escalated')

    // The condition goes away; the very next snapshot reflects it without any cleanup step.
    seedFlow({ state: 'done', rounds: 6 })
    const after = buildWebState({ liveTmuxTarget: () => true }).runs[0]!.flow!
    expect(after.label).toBe('flow: closed')
    expect(after.tone).toBe('neutral')
    expect(after.attention).toBeNull()

    // And nothing was written into the lifecycle record on the way.
    expect(readFileSync(runPath, 'utf8')).toBe(before)
  })

  it('carries effort and auth_mode on WebTerminal with default fallback', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('a-default', 'r1', { role: 'root' }))
    writeAgent(makeAgent('a-tuned', 'r1', { role: 'worker', effort: 'high', auth_mode: 'api-key' }))

    const terminals = buildWebState({ liveTmuxTarget: () => true }).runs[0]!.terminals
    const def = terminals.find(t => t.id === 'a-default')!
    const tuned = terminals.find(t => t.id === 'a-tuned')!

    expect(def.effort).toBe('default')
    expect(def.auth_mode).toBe('default')
    expect(tuned.effort).toBe('high')
    expect(tuned.auth_mode).toBe('api-key')
  })

  it('preserves Unicode letters in agent monograms and falls back for punctuation-only nicknames', () => {
    writeRun(makeRun('r1'))
    writeAgent(makeAgent('cjk', 'r1', { role: 'root', provider: 'codex', nickname: '分析' }))
    writeAgent(makeAgent('ar', 'r1', { role: 'worker', provider: 'codex', nickname: 'أحمد' }))
    writeAgent(makeAgent('accent', 'r1', { role: 'worker', provider: 'codex', nickname: 'Élodie' }))
    writeAgent(makeAgent('expands', 'r1', { role: 'worker', provider: 'codex', nickname: 'aß' }))
    writeAgent(makeAgent('punct', 'r1', { role: 'worker', provider: 'codex', nickname: '---' }))

    const terminals = buildWebState({ liveTmuxTarget: () => true }).runs[0]!.terminals
    expect(terminals.find(t => t.id === 'cjk')!.monogram).toBe('分析')
    expect(terminals.find(t => t.id === 'ar')!.monogram).toBe('أح')
    expect(terminals.find(t => t.id === 'accent')!.monogram).toBe('ÉL')
    expect(terminals.find(t => t.id === 'expands')!.monogram).toBe('AS')
    expect(terminals.find(t => t.id === 'punct')!.monogram).toBe('CO')
  })
})
