import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window } from 'happy-dom'
import { LANGUAGE_OPTIONS, type LanguageCode } from '../src/i18n/languages.js'
import { localeCatalog, translate, translatePhrase, type TranslationKey } from '../src/i18n/catalog.js'
import { en } from '../src/i18n/locales/en.js'
import { de } from '../src/i18n/locales/de.js'
import { fr } from '../src/i18n/locales/fr.js'
import { es } from '../src/i18n/locales/es.js'
import { pt } from '../src/i18n/locales/pt.js'
// Aliased: the Italian locale module is named `it`, which is also the vitest case function.
import { it as itLocale } from '../src/i18n/locales/it.js'
import { tr } from '../src/i18n/locales/tr.js'
import { ru } from '../src/i18n/locales/ru.js'
import { zhHans } from '../src/i18n/locales/zh-Hans.js'
import { ar } from '../src/i18n/locales/ar.js'
import { CONFIG_FIELDS } from '../src/core/config.js'
import { multiplexerText } from '../src/utils/display.js'

// Every non-English locale, keyed by language code. Imported directly (not through the catalog) so
// a missing translation cannot hide behind the English fallback.
const LOCALE_KEYS: Record<string, Record<string, string>> = {
  de: de.keys, fr: fr.keys, es: es.keys, pt: pt.keys, it: itLocale.keys,
  tr: tr.keys, ru: ru.keys, 'zh-Hans': zhHans.keys, ar: ar.keys,
}

const LOCALE_PHRASES: Record<string, Record<string, string>> = {
  de: de.phrases, fr: fr.phrases, es: es.phrases, pt: pt.phrases, it: itLocale.phrases,
  tr: tr.phrases, ru: ru.phrases, 'zh-Hans': zhHans.phrases, ar: ar.phrases,
}

describe('i18n language catalog', () => {
  it('exposes the existing doctor status phrases as web keys in every locale', () => {
    for (const option of LANGUAGE_OPTIONS.filter(option => option.code !== 'en')) {
      const keys = LOCALE_KEYS[option.code]!
      expect(keys['web.doctorStatusOk']).toBe(translatePhrase(option.code, 'ok'))
      expect(keys['web.doctorStatusWarn']).toBe(translatePhrase(option.code, 'warn'))
      expect(keys['web.doctorStatusFail']).toBe(translatePhrase(option.code, 'fail'))
    }
  })

  it('translates every Doctor fix hint in every non-English locale', () => {
    const hints = [
      'Install tmux and make sure it is on PATH.',
      'Reinstall reevesagents so the optional @lydell/node-pty and @xterm/headless packages install.',
      'Install at least one supported provider CLI and make sure it is on PATH.',
      'Fix directory permissions or set REEVES_REGISTRY to a writable path.',
    ]
    for (const { code } of LANGUAGE_OPTIONS.filter(option => option.code !== 'en')) {
      for (const hint of hints) {
        const translated = translatePhrase(code, hint)
        expect(translated, `${code} is missing "${hint}"`).toBeTruthy()
        expect(translated, `${code} still shows "${hint}" in English`).not.toBe(hint)
      }
    }
  })

  it('includes the requested languages in first-run order', () => {
    expect(LANGUAGE_OPTIONS.map(option => option.code)).toEqual([
      'en',
      'de',
      'fr',
      'es',
      'pt',
      'it',
      'tr',
      'ru',
      'zh-Hans',
      'ar',
    ])
  })

  it('has compact translated labels for the main switchers', () => {
    for (const option of LANGUAGE_OPTIONS) {
      expect(option.flag.length).toBeGreaterThan(0)
      expect(translate(option.code, 'language.title')).not.toBe('language.title')
      expect(translate(option.code, 'welcome.newRun')).not.toBe('welcome.newRun')
      expect(translate(option.code, 'web.newRun')).not.toBe('web.newRun')
    }
  })

  it('translates shared TUI phrases without changing unknown runtime text', () => {
    expect(translatePhrase('tr', 'New Run')).toBe('Yeni run')
    expect(translatePhrase('tr', 'Cancel')).toBe('İptal')
    expect(translatePhrase('tr', 'Switch to tmux tabs')).toBe('tmux sekmelerine geç')
    expect(translatePhrase('de', 'Stop Run')).toBe('Run stoppen')
    expect(translatePhrase('de', 'Back')).toBe('Zurück')
    expect(translatePhrase('ar', 'Actions')).toBe('إجراءات')
    expect(translatePhrase('fr', 'custom-run-name')).toBe('custom-run-name')
  })

  it('inserts placeholder values literally, without $-pattern expansion', () => {
    expect(translate('en', 'history.movedToast', { name: '$&' })).toContain('$&')
    expect(translate('en', 'history.movedToast', { name: 'a$$b' })).toContain('a$$b')
  })

  it('translates new web lifecycle labels', () => {
    expect(translate('tr', 'web.statusEnded')).toBe('bitti')
    expect(translate('de', 'web.useProvider', { name: 'Codex' })).toBe('Codex verwenden')
    expect(translate('zh-Hans', 'history.movedToast', { name: 'Run A' })).toBe('Run A 已移到历史')
  })

  it('defines every Web client label key in the English source', () => {
    const clientSource = readFileSync(join(process.cwd(), 'src/surfaces/webui/client/app.js'), 'utf8')
    const keys = [...new Set(
      [...clientSource.matchAll(/'((?:web|common)\.[^']+)'\s*:/g)].map(match => match[1]!),
    )]
    // Every key the web client references must resolve through the catalog, not echo back.
    for (const key of keys) {
      expect(translate('en', key as TranslationKey)).not.toBe(key)
    }
    expect(translate('tr', 'web.noLiveTmuxTarget')).toBe('run tmux oturumu kullanılamıyor')
    expect(translate('de', 'web.openAgent')).toBe('Öffnen')
  })
})

// The Insights dialog keys (Plan + Logs tabs): a locale that only has the English source would silently show
// English inside a translated UI, so the parity check covers them the same way it covers `flow.*`.
const INSIGHTS_KEYS = [
  'web.logs', 'web.insightsTitle', 'web.insightsSubtitle', 'web.tabPlan', 'web.tabLogs', 'web.logsAllRuns',
  'web.planFilterAll', 'web.planFilterOpen', 'web.planFilterWaiting', 'web.planWaitingTitle', 'web.planNeedsBrief',
  'web.planBlockedOwner', 'web.planEmptyTitle', 'web.planEmptyBody', 'web.logsEmptyTitle', 'web.logsEmptyBody',
  'web.logsMarkRead', 'web.logsMarkedRead', 'web.logsRun', 'web.logsUnreadOnly', 'web.planStatus', 'web.planCommit',
  'web.planRounds', 'web.planNotes', 'web.planBrief', 'web.planStatus_pending', 'web.planStatus_needs_brief',
  'web.planStatus_queued', 'web.planStatus_in_work', 'web.planStatus_reviewing', 'web.planStatus_done',
  'web.planStatus_blocked_owner', 'web.planStatus_skipped', 'web.planStatus_missing', 'web.planMissingSince',
  'web.ticksNow', 'web.ticksNext', 'web.ticksNone', 'web.ticksWaiting', 'web.logsCount', 'web.logsLoadOlder',
  'web.logsKind', 'web.logsAllKinds', 'web.filterByKindLabel',
  'web.logsSeverity', 'web.logsAllSeverities', 'web.filterBySeverityLabel',
]

describe('insights dialog key parity', () => {
  // A locale may spell a word exactly as English does ("Plan", "Run", "Status"); listed per key so the rule stays
  // strict everywhere else. German/French/Italian/Portuguese/Spanish happen to share these three.
  const SAME_AS_ENGLISH = new Set<string>([
    'de.web.tabPlan', 'es.web.tabPlan', 'fr.web.tabPlan', 'it.web.tabPlan', 'pt.web.tabPlan',
    'de.web.logsRun', 'es.web.logsRun', 'fr.web.logsRun', 'it.web.logsRun', 'pt.web.logsRun',
    'de.web.planStatus_reviewing', 'es.web.planStatus_reviewing', 'fr.web.planStatus_reviewing',
    'it.web.planStatus_reviewing', 'pt.web.planStatus_reviewing',
    // "Plan" is the same word in several languages and is kept as the product's own name.
    'de.web.tabPlan', 'es.web.tabPlan', 'fr.web.tabPlan', 'it.web.tabPlan', 'pt.web.tabPlan', 'tr.web.tabPlan',
  ])

  it('defines every Insights key in all ten locales, and none of them is the English source', () => {
    expect(INSIGHTS_KEYS.length).toBeGreaterThanOrEqual(30)
    for (const key of INSIGHTS_KEYS) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
    }
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of INSIGHTS_KEYS) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        // Two locales legitimately spell a short word as English does; the rest must differ.
        if (SAME_AS_ENGLISH.has(`${code}.${key}`)) continue
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
  })
})

describe('shortcut help key parity', () => {
  const SHORTCUT_KEYS = [
    'web.shortcutHelpTitle', 'web.shortcutPreviousNext', 'web.shortcutOpen', 'web.shortcutExitTerminal',
  ] as const

  it('defines every shortcut help key in all nine translated locales', () => {
    for (const key of SHORTCUT_KEYS) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
    }
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of SHORTCUT_KEYS) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
  })
})

describe('i18n key parity', () => {
  // A locale may legitimately spell a word exactly as English does; it is listed here with the
  // reason instead of weakening the rule for every key.
  const SAME_AS_ENGLISH = new Set([
    'fr.flow.meta.attention',
    // "plan" is the same noun in these three, and the segment is a bare `plan N/M` label.
    'fr.flow.work.plan_segment', 'es.flow.work.plan_segment', 'tr.flow.work.plan_segment',
  ])

  it('keeps both terminal-size placeholders in each localized resize message', () => {
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of ['frame.resizeMinimum', 'frame.resizeCurrent'] as const) {
        expect(keys[key], `${code} is missing ${key}`).toContain('{{cols}}')
        expect(keys[key]).toContain('{{rows}}')
        expect(keys[key]).not.toBe(en[key])
      }
    }
  })

  it('keeps both placeholders in each localized pagination label', () => {
    expect(translate('en', 'common.pageOf', { page: 2, total: 4 })).toBe('page 2 of 4')
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      expect(keys['common.pageOf'], `${code} is missing common.pageOf`).toContain('{{page}}')
      expect(keys['common.pageOf']).toContain('{{total}}')
      expect(keys['common.pageOf']).not.toBe(en['common.pageOf'])
    }
  })

  it('defines every flow key in all nine translated locales', () => {
    const flowKeys = Object.keys(en).filter(key => key.startsWith('flow.'))
    // Guard the guard: an empty list would make the loop below pass without checking anything.
    expect(flowKeys.length).toBeGreaterThanOrEqual(11)

    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of flowKeys) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        if (SAME_AS_ENGLISH.has(`${code}.${key}`)) continue
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe(
          (en as Record<string, string>)[key],
        )
      }
    }
  })

  it('keeps every placeholder a flow badge relies on', () => {
    for (const option of LANGUAGE_OPTIONS) {
      const badge = translate(option.code, 'flow.badge.rounds', { status: 'review', rounds: 2, max: 6 })
      expect(badge).toContain('review')
      expect(badge).toContain('2')
      expect(badge).toContain('6')
      expect(badge).not.toContain('{{')
      // The bare form drops the ratio, not the language.
      expect(translate(option.code, 'flow.badge.status', { status: 'review' })).toContain('review')
    }
  })
})

describe('usage hold placeholders', () => {
  it('keeps the same placeholders in every locale', () => {
    const placeholders = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort()
    const holdKeys = (Object.keys(en) as TranslationKey[]).filter(key => key.startsWith('flow.hold.'))
    expect(holdKeys).toHaveLength(5)
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of holdKeys) {
        expect(placeholders(keys[key] ?? ''), `${code}.${key}`).toEqual(placeholders(en[key]))
      }
    }
  })
})

// The work-items view: the run-card badge names the current task and its holder, and the Plan tab labels spec rows. Every
// string a reader sees comes from a key, so the parity rule covers this family too — a locale that only has the English
// source would silently show English inside a translated UI.
const WORK_KEYS = [
  'flow.work.dispatching', 'flow.work.in_work', 'flow.work.reviewing', 'flow.work.nothing',
  'flow.work.unknown', 'flow.work.unknown_detail', 'flow.work.plan_segment',
  'flow.work.holder_dev', 'flow.work.holder_reviewer',
  'web.planSpecOrigin', 'web.planGated', 'web.planDerivedCaption', 'web.planDispatchUnknown',
  'web.planStatus_dispatching', 'web.planStatus_handed_over',
  'web.mcpToolsLabel', 'web.mcpToolsFull', 'web.mcpToolsCore',
]

describe('work-items key parity', () => {
  // A parenthetical is the same punctuation in these languages: the two halves are translated
  // separately, and only the brackets around them are shared with the English source.
  const SAME_PATTERN = new Set(['de.web.planGated', 'fr.web.planGated', 'es.web.planGated', 'pt.web.planGated',
    'it.web.planGated', 'tr.web.planGated', 'ru.web.planGated', 'ar.web.planGated'])
  // `plan` is the same noun in these three.
  const SAME_WORD = new Set(['fr.flow.work.plan_segment', 'es.flow.work.plan_segment', 'tr.flow.work.plan_segment'])

  it('defines every work-item key in all ten locales, and none of them is the English source', () => {
    for (const key of WORK_KEYS) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
    }
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of WORK_KEYS) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        if (SAME_PATTERN.has(`${code}.${key}`) || SAME_WORD.has(`${code}.${key}`)) continue
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
  })

  it('keeps the placeholders the badge and the Plan tab fill in', () => {
    for (const option of LANGUAGE_OPTIONS) {
      for (const key of ['flow.work.dispatching', 'flow.work.in_work', 'flow.work.reviewing'] as const) {
        const text = translate(option.code, key, { id: 'UI-143' })
        expect(text).toContain('UI-143')
        expect(text).not.toContain('{{')
      }
      expect(translate(option.code, 'flow.work.holder_dev', { agent: 'dev-1' })).toContain('dev-1')
      expect(translate(option.code, 'flow.work.plan_segment', { done: 3, total: 7 })).toContain('3')
      expect(translate(option.code, 'web.planGated', { status: 'reviewing', state: 'paused' })).toContain('paused')
    }
  })
})

// The crash fallback's fixed strings. The caught exception message is shown verbatim by the
// component, so it is deliberately not a key and is not part of this parity check.
const ERROR_BOUNDARY_KEYS = ['errorBoundary.title', 'errorBoundary.quitHint'] as const

describe('error boundary key parity', () => {
  // "ERROR" is the Spanish word as well.
  const SAME_AS_ENGLISH = new Set(['es.errorBoundary.title'])

  it('defines the crash fallback strings in every translated locale', () => {
    for (const key of ERROR_BOUNDARY_KEYS) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
    }
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of ERROR_BOUNDARY_KEYS) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        if (SAME_AS_ENGLISH.has(`${code}.${key}`)) continue
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
  })
})

// Fixed text of three states a reader reaches when something is starting or missing. The runtime detail after the web
// prefix is shown verbatim by the client, so only the prefix is a key.
const FAILURE_STATE_KEYS = ['newRun.startingWizard', 'run.notFound', 'web.stateLoadErrorPrefix'] as const

describe('failure state key parity', () => {
  it('defines the fixed text in every translated locale', () => {
    for (const key of FAILURE_STATE_KEYS) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
    }
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of FAILURE_STATE_KEYS) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
  })

  it('words the missing run like the phrase the other run screens use', () => {
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      expect(keys['run.notFound']).toBe(translatePhrase(code as LanguageCode, 'Run not found.'))
    }
  })
})

// Phrases fall back to their English text silently, so these check the locale maps for an entry. Whether the entry
// differs from English is not checked: German uses "Flow" as its own term.
describe('TUI phrase parity', () => {
  const NEW_RUN_AND_STATUS_PHRASES = [
    'Extra Args',
    'optional launch flags, e.g. --remote-control',
    'Permissions / Effort',
    'enter edit/select · ←→ quick cycle · esc done/back',
    'enter choose model · ↑↓ move · esc close',
    '↑↓ scroll · enter back · esc back',
    'Flow',
    'Checks',
  ]

  it('defines every fixed hint on the Agent Detail and Agent Output screens in every translated locale', () => {
    const hints = [
      'view recent output', 'view initial prompt and status', 'switch to this agent window',
      'agent has ended', 'no tmux window', 'fetch output now',
      'live peek of the tmux pane', 'no output', 'initial prompt and status', 'switch tmux to this agent window',
      'stop this agent', 'stop workers first', 'delete stopped agent',
      'return to agents list', 'return to agent detail',
    ]
    for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
      for (const hint of hints) {
        expect(phrases[hint], `${code} is missing "${hint}"`).toBeTruthy()
        expect(phrases[hint], `${code} "${hint}" still holds the English source`).not.toBe(hint)
      }
    }
  })

  it('defines the launch flags field, status hints and section titles in every translated locale', () => {
    for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
      for (const phrase of NEW_RUN_AND_STATUS_PHRASES) {
        expect(phrases[phrase], `${code} is missing "${phrase}"`).toBeTruthy()
      }
    }
  })

  it('defines the agent permission and auth picker phrases in every translated locale', () => {
    const pickerPhrases = [
      'Ask first', 'Skip prompts', 'API key', 'Default login',
      'trusted workspaces only', 'provider asks before sensitive actions', 'Auth',
    ]
    for (const phrase of pickerPhrases) {
      expect(translatePhrase('en', phrase)).toBe(phrase)
      for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
        expect(phrases[phrase], `${code} is missing "${phrase}"`).toBeTruthy()
        expect(translatePhrase(code as LanguageCode, phrase)).toBe(phrases[phrase])
      }
    }
  })

  it('translates every multiplexer phrase for tmux and for winmux in every translated locale', () => {
    const phrases = [
      'Planned Tmux Windows',
      'Switch to tmux tabs',
      'switch to this run tmux session',
      'switch to tmux tabs for this run',
      'switch tmux to this agent window',
      'no tmux window',
      'live peek of the tmux pane',
      'tmux window name; letters, digits, dashes',
    ]
    for (const { code } of LANGUAGE_OPTIONS.filter(option => option.code !== 'en')) {
      for (const phrase of phrases) {
        const translated = LOCALE_PHRASES[code]![phrase]
        expect(translated, `${code} is missing "${phrase}"`).toContain('tmux')
        expect(translatePhrase(code, multiplexerText(phrase, 'linux'))).toBe(translated)
        expect(translatePhrase(code, multiplexerText(phrase, 'win32'))).toBe(translated!.replaceAll('tmux', 'winmux'))
      }
    }
    expect(translatePhrase('en', multiplexerText('Planned Tmux Windows', 'win32'))).toBe('Planned Winmux Windows')
  })

  it('keeps localized web disabled reasons translated after winmux substitution', async () => {
    const keys = ['web.noLiveTmuxTarget', 'web.noAgentWindow', 'web.unavailableBody'] as const
    for (const { code } of LANGUAGE_OPTIONS.filter(option => option.code !== 'en')) {
      for (const key of keys) {
        const translated = translate(code, key)
        expect(translated, `${code}.${key}`).toContain('tmux')
        expect(translated, `${code}.${key}`).not.toBe(en[key])
        const winText = multiplexerText(translated, 'win32')
        expect(winText).toBe(translated.replaceAll('tmux', 'winmux'))
        expect(winText).not.toContain('tmux')
      }
    }

    const clientRoot = join(process.cwd(), 'src/surfaces/webui/client')
    const read = (file: string) => readFileSync(join(clientRoot, file), 'utf8')
    const window = new Window({ url: 'http://localhost' })
    try {
      const { document } = window
      document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
        .replace(/<script[^>]*><\/script>/g, '')
      window.localStorage.setItem('reeves.welcomed', '1')

      const state = {
        providers: [],
        language: { current: 'tr', languages: LANGUAGE_OPTIONS, translations: localeCatalog('tr') },
        runs: [{
          id: 'r1',
          name: 'run-r1',
          status: 'stale',
          working_dir: '/tmp',
          canStop: false,
          canDelete: false,
          flow: null,
          terminals: [
            {
              id: 'a1', nickname: 'stale-agent', provider: 'cc', provider_label: 'Claude Code', model: '',
              role: 'root', auth_mode: 'default', effort: 'default', status: 'working', attention: null,
              headless: false, hasWindow: true, canAttach: false, canKill: false, canDelete: false,
              disabledReason: 'run winmux session is unavailable', monogram: 'ST', color: '#888', task: '',
            },
            {
              id: 'a2', nickname: 'nowin-agent', provider: 'cc', provider_label: 'Claude Code', model: '',
              role: 'worker', auth_mode: 'default', effort: 'default', status: 'queued', attention: null,
              headless: false, hasWindow: false, canAttach: false, canKill: false, canDelete: false,
              disabledReason: 'agent has no winmux window', monogram: 'NW', color: '#888', task: '',
            },
          ],
        }],
      }

      const fetch = vi.fn(async (url: string) => ({
        ok: true,
        text: async () => JSON.stringify(url === '/api/state' ? state : null),
      }))
      class Events {}
      for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
        new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
          window, document, fetch, Events, { setInterval: vi.fn() },
        )
      }

      await vi.waitFor(() => {
        const hints = [...document.querySelectorAll('.card-open-hint')].map(el => el.textContent)
        expect(hints).toEqual(['run winmux oturumu kullanılamıyor', "agent'ın winmux penceresi yok"])
      })
    } finally {
      window.close()
    }
  })

  it('defines every Config field label, theme value and hint in every translated locale', () => {
    const labels = CONFIG_FIELDS.map(field => field.label)
    expect(labels).toContain('web theme')
    for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
      for (const phrase of [...labels, 'dark', 'light', '← → cycle']) {
        expect(phrases[phrase], `${code} is missing "${phrase}"`).toBeTruthy()
      }
    }
  })

  it('translates the web theme options in every translated locale', () => {
    for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
      for (const key of ['web.themeDark', 'web.themeLight'] as const) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe(en[key])
      }
    }
  })

  it('defines the fallback TUI labels in every non-English locale and keeps English unchanged', () => {
    const fallbackPhrases = [
      'Provider default',
      '(no prompt)',
      '(no note)',
      '(no prompt set)',
      'ReevesAgents reference',
    ] as const
    for (const phrase of fallbackPhrases) {
      expect(translatePhrase('en', phrase)).toBe(phrase)
      for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
        expect(phrases[phrase], `${code} is missing "${phrase}"`).toBeTruthy()
        expect(phrases[phrase], `${code} still holds English for "${phrase}"`).not.toBe(phrase)
        expect(translatePhrase(code as LanguageCode, phrase)).toBe(phrases[phrase])
      }
    }
  })

  it('defines the preset description labels and save hints in every translated locale', () => {
    for (const key of ['web.presetDescriptionLabel', 'web.presetDescriptionPlaceholder'] as const) {
      expect((en as Record<string, string>)[key], `en is missing ${key}`).toBeTruthy()
      for (const [code, keys] of Object.entries(LOCALE_KEYS)) {
        expect(keys[key], `${code} is missing ${key}`).toBeTruthy()
        expect(keys[key], `${code}.${key} still holds the English source`).not.toBe((en as Record<string, string>)[key])
      }
    }
    const savePhrases = [
      'Description',
      'letters, digits, dashes · enter next · esc cancel',
      'optional description · enter save · esc back',
      'enter next · esc cancel',
      'enter save · esc back',
    ] as const
    // French spells "Description" identically to English.
    const samePhraseAsEnglish = new Set(['fr.Description'])
    for (const phrase of savePhrases) {
      for (const [code, phrases] of Object.entries(LOCALE_PHRASES)) {
        expect(phrases[phrase], `${code} is missing "${phrase}"`).toBeTruthy()
        if (samePhraseAsEnglish.has(`${code}.${phrase}`)) continue
        expect(phrases[phrase], `${code} still holds English for "${phrase}"`).not.toBe(phrase)
      }
    }
  })
})
