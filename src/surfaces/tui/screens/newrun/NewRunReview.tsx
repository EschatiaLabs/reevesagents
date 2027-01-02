// Step 4/4: Review the full run config and start, edit, or cancel.
// Only the action rows are selectable; the summary above is read-only.

import { useState } from 'react'
import { useInput, useWindowSize } from 'ink'
import { Frame, frameBodyRows } from '../../components/Frame.js'
import { Row } from '../../components/Row.js'
import { Section, SectionEnd } from '../../components/Section.js'
import { StepIndicator } from '../../components/StepIndicator.js'
import { useRouter } from '../../router.js'
import { useWizard } from '../../contexts/WizardContext.js'
import { useLanguage } from '../../contexts/LanguageContext.js'
import { translatePhrase } from '../../../../i18n/catalog.js'
import { modelBadgeLabel, modelColor, multiplexerText, providerColor, providerDisplayName } from '../../../../utils/display.js'
import { providerSupportsEffort } from '../../../../core/providers.js'
import type { Permissions } from '../../../../core/types.js'

type ActionId = 'start' | 'back' | 'cancel'
const ACTION_LABEL_WIDTH = Math.max('Start Run'.length, 'Back to Edit'.length, 'Reset Wizard'.length)

function permissionDisplay(value: Permissions): string {
  return value === 'skip' ? 'Skip prompts' : 'Ask first'
}

export function NewRunReview() {
  const { push, pop } = useRouter()
  const { state, reset } = useWizard()
  const { t, language } = useLanguage()
  const { rows: termRows } = useWindowSize()
  const bodyRows = frameBodyRows(termRows, true, false)
  const showStep = bodyRows > 14
  const showActionBorders = bodyRows > 7

  const actions: Array<{ id: ActionId; label: string; hint: string }> = [
    { id: 'start', label: 'Start Run', hint: 'launch the run and its agents' },
    { id: 'back', label: 'Back to Edit', hint: 'return to agents step' },
    { id: 'cancel', label: 'Reset Wizard', hint: 'clear and return' },
  ]

  const [selectedIdx, setSelectedIdx] = useState(0)
  const [reviewOffset, setReviewOffset] = useState(0)

  function handleAction(id: ActionId): void {
    if (id === 'start') push('NewRunStarting')
    else if (id === 'back') pop()
    else if (id === 'cancel') { reset(); pop() }
  }

  const promptPreview = state.root.prompt.length > 40
    ? state.root.prompt.slice(0, 40) + '...'
    : state.root.prompt
  const showEffort = providerSupportsEffort(state.root.provider)
  const permission = translatePhrase(language, permissionDisplay(state.root.permissions))
  const permissionsSummary = showEffort ? `${permission} · ${state.root.effort}` : permission

  const reviewRows = [
    <Section key="run" label="Run" />,
    <Row key="name" selected={false} primary="Name" trailing={state.name || '(unset)'} />,
    <Row key="directory" selected={false} primary="Working Dir" trailing={state.workingDir || '(none)'} />,
    <SectionEnd key="run-end" />,
    <Section key="root" label="First Agent" />,
    <Row key="provider" selected={false} primary="Provider" badge={{ label: providerDisplayName(state.root.provider), color: providerColor(state.root.provider) }} />,
    <Row key="model" selected={false} primary="Model" badge={{ label: modelBadgeLabel(state.root.model), color: modelColor(state.root.model, state.root.provider) }} />,
    <Row key="prompt" selected={false} primary="Prompt" trailing={promptPreview || '(none)'} />,
    <Row key="permissions" selected={false} primary={showEffort ? 'Permissions / Effort' : 'Permissions'} trailing={permissionsSummary} verbatim="trailing" />,
    ...(state.root.extraArgs.trim() ? [
      <Row key="extra-args" selected={false} primary="Extra Args" trailing={state.root.extraArgs.trim()} />,
    ] : []),
    <SectionEnd key="root-end" />,
    ...(state.workers.length ? [
      <Section key="workers" label={t('runtime.additionalAgentsCount', { count: state.workers.length })} />,
      ...state.workers.map((worker, idx) => (
        <Row
          key={`worker-${idx}`}
          selected={false}
          primary={worker.nickname || `agent-${idx + 2}`}
          badges={[
            { label: providerDisplayName(worker.provider), color: providerColor(worker.provider) },
            { label: modelBadgeLabel(worker.model), color: modelColor(worker.model, worker.provider) },
          ]}
          trailing={permissionDisplay(worker.permissions)}
        />
      )),
      <SectionEnd key="workers-end" />,
    ] : []),
    <Section key="windows" label={multiplexerText('Planned Tmux Windows')} />,
    <Row key="window-1" selected={false} primary={t('runtime.agentN', { n: 1 })} trailing={providerDisplayName(state.root.provider)} />,
    ...state.workers.map((worker, idx) => (
      <Row
        key={`window-${idx + 2}`}
        selected={false}
        primary={t('runtime.agentN', { n: idx + 2 })}
        trailing={worker.nickname || providerDisplayName(worker.provider)}
      />
    )),
    <SectionEnd key="windows-end" />,
  ]
  // Frame clips overflowing children. Render only the review rows that fit above the actions.
  const reviewHeight = Math.max(0, bodyRows - actions.length - Number(showStep) - (showActionBorders ? 2 : 0))
  const lastOffset = Math.max(0, reviewRows.length - reviewHeight)
  const firstReviewRow = Math.min(reviewOffset, lastOffset)

  useInput((_input, key) => {
    if (key.upArrow) { setSelectedIdx(i => Math.max(0, i - 1)); return }
    if (key.downArrow) { setSelectedIdx(i => Math.min(actions.length - 1, i + 1)); return }
    if (key.pageUp) { setReviewOffset(Math.max(0, firstReviewRow - reviewHeight)); return }
    if (key.pageDown) { setReviewOffset(Math.min(lastOffset, firstReviewRow + reviewHeight)); return }
    if (key.escape || key.backspace) { pop(); return }
    if (key.return) { handleAction(actions[selectedIdx]!.id) }
  })

  return (
    <Frame
      breadcrumb={['ReevesAgents', 'New Run', 'Review']}
      tagline="Review the run and agents before starting."
      statusKeys={lastOffset > 0 && reviewHeight > 0 ? 'PgUp/PgDn review · ↑↓ move · enter select' : 'enter select · ↑↓ move · esc back'}
    >
      {showStep && <StepIndicator step={4} total={4} name="Review" />}
      {reviewRows.slice(firstReviewRow, firstReviewRow + reviewHeight)}
      {showActionBorders && <Section label="Actions" />}
      {actions.map((action, idx) => (
        <Row
          key={action.id}
          selected={selectedIdx === idx}
          primary={action.label}
          primaryWidth={ACTION_LABEL_WIDTH}
          hint={action.hint}
        />
      ))}
      {showActionBorders && <SectionEnd />}
    </Frame>
  )
}
