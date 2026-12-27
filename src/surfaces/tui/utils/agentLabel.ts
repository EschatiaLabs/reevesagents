// Localized agent labels shared across run screens.

import type { TaskStatus } from '../../../core/types.js'
import type { TranslationKey } from '../../../i18n/catalog.js'

type Translate = (_key: TranslationKey, _values?: Record<string, string | number>) => string

const taskStatusKeys: Record<TaskStatus, TranslationKey> = {
  queued: 'web.statusQueued',
  working: 'web.statusWorking',
  done: 'web.statusDone',
  failed: 'web.statusFailed',
  blocked: 'web.statusBlocked',
}

export function taskStatusLabel(t: Translate, status: TaskStatus): string {
  return t(taskStatusKeys[status])
}

export function agentCountLabel(t: Translate, count: number): string {
  return count === 1
    ? t('runtime.agentsOne', { count })
    : t('runtime.agentsMany', { count })
}
