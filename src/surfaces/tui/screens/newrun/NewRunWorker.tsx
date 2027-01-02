// Step 3b: edit one additional agent slot. Reached from step 3 by Enter.
// Same inline editing pattern as the first-agent step.

import { useState } from 'react'
import { useInput, useWindowSize } from 'ink'
import { Frame, frameBodyRows } from '../../components/Frame.js'
import { Row } from '../../components/Row.js'
import { ModelOptionList } from '../../components/ModelOptionList.js'
import { useModelOptions } from '../../components/useModelOptions.js'
import { Section, SectionEnd } from '../../components/Section.js'
import { StepIndicator } from '../../components/StepIndicator.js'
import { TextField, textFieldRowCount } from '../../components/TextField.js'
import { useRouter } from '../../router.js'
import { useLanguage } from '../../contexts/LanguageContext.js'
import { useWizard } from '../../contexts/WizardContext.js'
import type { WorkerConfig } from '../../contexts/WizardContext.js'
import { space } from '../../utils/tokens.js'
import { PROVIDERS, providerSupportsAuthMode, providerSupportsEffort } from '../../../../core/providers.js'
import { modelDisplayName } from '../../../../core/model-catalog.js'
import { modelBadgeLabel, modelColor, multiplexerText, providerColor, providerDisplayName } from '../../../../utils/display.js'
import type { Permissions, Effort, AuthMode, Provider } from '../../../../core/types.js'

const PERMISSIONS_VALUES: Permissions[] = ['ask', 'skip']
const EFFORT_VALUES: Effort[] = ['default', 'low', 'medium', 'high', 'xhigh', 'max']
const AUTH_MODE_VALUES: AuthMode[] = ['default', 'api-key']

function permissionDisplay(value: Permissions): string {
  return value === 'skip' ? 'Skip prompts' : 'Ask first'
}

function authModeDisplay(value: AuthMode): string {
  return value === 'api-key' ? 'API key' : 'Default login'
}

type FieldId = 'nickname' | 'provider' | 'model' | 'prompt' | 'workingDir' | 'permissions' | 'authMode' | 'effort' | 'extraArgs'
type ActionId = 'save' | 'remove' | 'cancel'
const ACTION_LABEL_WIDTH = Math.max('Done'.length, 'Remove This Agent'.length, 'Back'.length)

interface PickerField { kind: 'picker'; id: FieldId; label: string; current: string; values: readonly string[]; display?: string; hint?: string }
interface TextFieldDef { kind: 'text'; id: FieldId; label: string; value: string; helpText: string; required: boolean }
type Field = PickerField | TextFieldDef

function cycle<T>(values: readonly T[], current: T, dir: 1 | -1): T {
  if (values.length === 0) return current
  const idx = values.indexOf(current)
  if (idx === -1) return values[dir === 1 ? 0 : values.length - 1]!
  const next = (idx + dir + values.length) % values.length
  return values[next]!
}

export function NewRunWorker() {
  const { pop, selectedWorkerIdx } = useRouter()
  const { state, updateWorker, removeWorker } = useWizard()
  const { language } = useLanguage()
  const { columns: termCols, rows: termRows } = useWindowSize()
  const bodyRows = frameBodyRows(termRows, true, false)
  const bodyColumns = Math.max(1, Math.max(1, termCols - 2) - space.sm * 2)
  const compactBody = bodyRows <= 9
  const maxFieldRows = Math.max(1, bodyRows - 2)
  const idx = selectedWorkerIdx ?? -1
  const worker: WorkerConfig | undefined = idx >= 0 ? state.workers[idx] : undefined

  const options = useModelOptions(worker?.provider)
  const fields: Field[] = (() => {
    if (!worker) return []
    const list: Field[] = [
      { kind: 'text', id: 'nickname', label: 'Nickname', value: worker.nickname, helpText: multiplexerText('tmux window name; letters, digits, dashes'), required: true },
      { kind: 'picker', id: 'provider', label: 'Provider', current: worker.provider, values: PROVIDERS, display: providerDisplayName(worker.provider) },
      {
        kind: 'picker',
        id: 'model',
        label: 'Model',
        current: worker.model,
        values: options.values,
        display: options.labels.get(worker.model) ?? modelDisplayName(worker.model),
        hint: 'optional · blank uses provider default',
      },
      { kind: 'text', id: 'prompt', label: 'Prompt', value: worker.prompt, helpText: 'optional initial prompt · enter newline · esc done', required: false },
      { kind: 'text', id: 'workingDir', label: 'Working Dir', value: worker.workingDir, helpText: 'optional, defaults to the run working dir', required: false },
      {
        kind: 'picker',
        id: 'permissions',
        label: 'Permissions',
        current: worker.permissions,
        values: PERMISSIONS_VALUES,
        display: permissionDisplay(worker.permissions),
        hint: worker.permissions === 'skip' ? 'trusted workspaces only' : 'provider asks before sensitive actions',
      },
    ]
    if (providerSupportsAuthMode(worker.provider)) {
      list.push({ kind: 'picker', id: 'authMode', label: 'Auth', current: worker.authMode, values: AUTH_MODE_VALUES, display: authModeDisplay(worker.authMode), hint: 'api-key uses the API key instead of the default login' })
    }
    if (providerSupportsEffort(worker.provider)) {
      list.push({ kind: 'picker', id: 'effort', label: 'Effort', current: worker.effort, values: EFFORT_VALUES })
    }
    list.push({ kind: 'text', id: 'extraArgs', label: 'Extra Args', value: worker.extraArgs, helpText: 'optional launch flags, e.g. --remote-control', required: false })
    return list
  })()

  const actions: Array<{ id: ActionId; label: string; hint: string }> = [
    { id: 'save', label: 'Done', hint: 'changes are saved automatically' },
    { id: 'remove', label: 'Remove This Agent', hint: 'delete and return' },
    { id: 'cancel', label: 'Back', hint: 'return to agents' },
  ]

  const totalRows = fields.length + actions.length
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [editingFieldId, setEditingFieldId] = useState<FieldId | null>(null)
  const [modelPickerOpen, setModelPickerOpen] = useState(false)
  const [modelPickerIdx, setModelPickerIdx] = useState(0)

  if (selectedIdx >= totalRows && totalRows > 0) {
    setSelectedIdx(totalRows - 1)
  }

  const activeIdx = totalRows > 0 ? Math.min(selectedIdx, totalRows - 1) : 0
  const itemHeights = [
    ...fields.map((field, fIdx) => {
      if (field.kind === 'picker') return 1
      return textFieldRowCount({
        columns: bodyColumns,
        language,
        label: field.label,
        value: field.value,
        helpText: field.helpText,
        required: field.required,
        selected: activeIdx === fIdx,
        editing: editingFieldId === field.id,
        multiline: field.id === 'prompt',
        maxRows: maxFieldRows,
      })
    }),
    ...actions.map(() => 1),
  ]

  function renderedFormHeight(start: number, end: number): number {
    const stepRows = compactBody ? 0 : 1
    const borderRows = compactBody ? 2 : (end >= fields.length ? 2 : 1)
    let rows = stepRows + borderRows
    for (let i = start; i <= end; i++) {
      rows += itemHeights[i] ?? 1
    }
    return rows
  }

  const visibleRows: number[] = (() => {
    if (totalRows === 0) return []
    let start = activeIdx
    for (let candidate = 0; candidate <= activeIdx; candidate++) {
      if (renderedFormHeight(candidate, activeIdx) <= bodyRows) {
        start = candidate
        break
      }
    }
    let end = activeIdx
    for (let candidate = activeIdx + 1; candidate < totalRows; candidate++) {
      if (renderedFormHeight(start, candidate) <= bodyRows) {
        end = candidate
      } else {
        break
      }
    }
    return Array.from({ length: end - start + 1 }, (_, offset) => start + offset)
  })()

  const visibleFieldRows = visibleRows.filter(rowIdx => rowIdx < fields.length)
  const visibleActionRows = visibleRows.filter(rowIdx => rowIdx >= fields.length)
  const fullModelPickerRows = 2 + options.values.length
  const unpagedFormRows = totalRows > 0 ? renderedFormHeight(0, totalRows - 1) : 0
  const inlineModelPicker = !compactBody && unpagedFormRows + fullModelPickerRows <= bodyRows
  const standaloneModelPicker = modelPickerOpen && !inlineModelPicker
  const pickerBudget = bodyRows - (compactBody ? 0 : 1)
  const standalonePickerCount = options.values.length + 2 <= pickerBudget
    ? Math.max(1, options.values.length)
    : Math.max(1, pickerBudget - 3)

  function moveUp(): void { setSelectedIdx(i => Math.max(0, i - 1)) }
  function moveDown(): void { setSelectedIdx(i => Math.min(totalRows - 1, i + 1)) }

  function openModelPicker(): void {
    if (!worker) return
    const values = options.values
    const modelIdx = values.indexOf(worker.model)
    setModelPickerIdx(modelIdx >= 0 ? modelIdx : 0)
    setModelPickerOpen(true)
  }

  function moveModelPicker(delta: 1 | -1): void {
    if (!worker) return
    const values = options.values
    setModelPickerIdx(modelIdx => (modelIdx + delta + values.length) % values.length)
  }

  function selectModel(): void {
    if (!worker || idx < 0) return
    const values = options.values
    updateWorker(idx, { model: values[modelPickerIdx] ?? '' })
    setModelPickerOpen(false)
  }

  function commitText(id: FieldId, value: string): void {
    if (idx < 0) return
    if (id === 'nickname') updateWorker(idx, { nickname: value })
    else if (id === 'prompt') updateWorker(idx, { prompt: value })
    else if (id === 'workingDir') updateWorker(idx, { workingDir: value })
    else if (id === 'extraArgs') updateWorker(idx, { extraArgs: value })
  }

  function cyclePicker(id: FieldId, dir: 1 | -1): void {
    if (!worker || idx < 0) return
    if (id === 'provider') updateWorker(idx, { provider: cycle(PROVIDERS, worker.provider, dir), model: '' })
    else if (id === 'model') updateWorker(idx, { model: cycle(options.values, worker.model, dir) })
    else if (id === 'permissions') updateWorker(idx, { permissions: cycle(PERMISSIONS_VALUES, worker.permissions, dir) })
    else if (id === 'authMode') updateWorker(idx, { authMode: cycle(AUTH_MODE_VALUES, worker.authMode, dir) })
    else if (id === 'effort') updateWorker(idx, { effort: cycle(EFFORT_VALUES, worker.effort, dir) })
  }

  function handleAction(id: ActionId): void {
    if (id === 'save') pop()
    else if (id === 'remove') { if (idx >= 0) removeWorker(idx); pop() }
    else if (id === 'cancel') pop()
  }

  useInput((_input, key) => {
    if (modelPickerOpen) {
      if (key.upArrow) { moveModelPicker(-1); return }
      if (key.downArrow) { moveModelPicker(1); return }
      if (key.return) { selectModel(); return }
      if (key.escape || key.backspace) { setModelPickerOpen(false); return }
      return
    }

    if (editingFieldId) return
    if (key.upArrow) { moveUp(); return }
    if (key.downArrow) { moveDown(); return }
    if (key.escape || key.backspace) { pop(); return }
    if (key.leftArrow || key.rightArrow) {
      const f = fields[selectedIdx]
      if (f?.kind === 'picker') cyclePicker(f.id, key.leftArrow ? -1 : 1)
      return
    }
    if (key.return) {
      if (selectedIdx < fields.length) {
        const f = fields[selectedIdx]!
        if (f.kind === 'text') setEditingFieldId(f.id)
        else if (f.id === 'model') openModelPicker()
        else cyclePicker(f.id, 1)
      } else {
        handleAction(actions[selectedIdx - fields.length]!.id)
      }
    }
  })

  if (!worker) {
    return (
      <Frame breadcrumb={['ReevesAgents', 'New Run', 'Agents', 'Agent']}>
        <Row selected={true} primary="Agent not found" hint="press Esc to go back" />
      </Frame>
    )
  }

  return (
    <Frame
      breadcrumb={['ReevesAgents', 'New Run', 'Agents', worker.nickname || `agent-${idx + 2}`]}
      tagline="Configure this additional agent."
      statusKeys={modelPickerOpen ? 'enter choose model · ↑↓ move · esc close' : 'enter edit/select · ←→ quick cycle · esc done/back'}
    >
      {!compactBody && <StepIndicator step={3} total={4} name="Agent" />}

      {standaloneModelPicker ? (
        <ModelOptionList
          provider={worker.provider}
          values={options.values}
          labels={options.labels}
          current={worker.model}
          selectedIdx={modelPickerIdx}
          visibleCount={standalonePickerCount}
        />
      ) : (
        <>
          {compactBody && <Section label={activeIdx < fields.length ? 'Agent' : 'Actions'} />}
          {visibleFieldRows.map((fIdx) => {
            const field = fields[fIdx]!
            if (field.kind === 'text') {
              return (
                <TextField
                  key={field.id}
                  label={field.label}
                  value={field.value}
                  helpText={field.helpText}
                  required={field.required}
                  selected={activeIdx === fIdx}
                  editing={editingFieldId === field.id}
                  multiline={field.id === 'prompt'}
                  maxRows={maxFieldRows}
                  onChange={(v) => commitText(field.id, v)}
                  onCommit={() => setEditingFieldId(null)}
                  onCancel={() => setEditingFieldId(null)}
                />
              )
            }
            const badge = pickerBadge(field, worker.provider)
            return (
              <Row
                key={field.id}
                selected={activeIdx === fIdx}
                primary={field.label}
                badge={badge}
                trailing={`‹ ${field.display ?? field.current} ›`}
                hint={activeIdx === fIdx ? field.hint ?? '← → cycle' : undefined}
              />
            )
          })}

          {modelPickerOpen && inlineModelPicker && (
            <ModelOptionList
              provider={worker.provider}
              values={options.values}
              labels={options.labels}
              current={worker.model}
              selectedIdx={modelPickerIdx}
            />
          )}

          {!compactBody && visibleActionRows.length > 0 && <Section label="Actions" />}

          {visibleActionRows.map(rowIdx => {
            const action = actions[rowIdx - fields.length]!
            return (
              <Row
                key={action.id}
                selected={activeIdx === rowIdx}
                primary={action.label}
                primaryWidth={ACTION_LABEL_WIDTH}
                hint={action.hint}
              />
            )
          })}
          <SectionEnd />
        </>
      )}
    </Frame>
  )
}

function pickerBadge(field: PickerField, provider: Provider): { label: string; color: string } | undefined {
  if (field.id === 'provider') return { label: providerDisplayName(field.current as Provider), color: providerColor(field.current as Provider) }
  if (field.id === 'model') return { label: modelBadgeLabel(field.current), color: modelColor(field.current, provider) }
  return undefined
}
