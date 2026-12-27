// App persistence: JSON presets.
// Inputs: preset definitions.
// Outputs: typed reads with defaults; atomic writes.
// Invariant: all reads return defaults on any parse error.

import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, renameSync, existsSync, chmodSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import type { AgentRecord, Preset, PresetSlot } from './types.js'
import { listAgents, nowIso, readRun, stateRoot } from './runs.js'
import { isProvider, normalizeAuthMode, normalizeEffort } from './providers.js'

function stateDir(): string {
  return stateRoot()
}

export function presetsDir(): string {
  return join(stateDir(), 'presets')
}


function atomicWrite(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8')
  chmodSync(tmp, 0o600) // presets can hold prompt text; match the runs/approvals 0600 hardening
  try {
    renameSync(tmp, path)
  } catch {
    writeFileSync(path, JSON.stringify(data, null, 2), 'utf-8')
  }
}

function normalizeSlot(raw: Record<string, unknown>, fallbackDir = ''): PresetSlot {
  // Read new field name first; fall back to legacy task_template for old presets.
  const promptRaw = typeof raw.initial_prompt === 'string'
    ? raw.initial_prompt
    : typeof raw.task_template === 'string'
    ? raw.task_template
    : ''
  return {
    nickname_template: typeof raw.nickname_template === 'string' ? raw.nickname_template : 'agent',
    provider: isProvider(raw.provider) ? raw.provider : 'cc',
    model: typeof raw.model === 'string' ? raw.model : '',
    auth_mode: normalizeAuthMode(raw.auth_mode),
    effort: normalizeEffort(raw.effort),
    initial_prompt: promptRaw,
    working_dir: typeof raw.working_dir === 'string' ? raw.working_dir : fallbackDir,
    permissions: raw.permissions === 'skip' ? 'skip' : 'ask',
    rc_enabled: typeof raw.rc_enabled === 'boolean' ? raw.rc_enabled : false,
  }
}

function normalizePreset(raw: unknown): Preset | null {
  if (typeof raw !== 'object' || raw === null) return null
  const obj = raw as Record<string, unknown>
  const legacyDir = typeof obj.working_dir_pattern === 'string' ? obj.working_dir_pattern : ''
  const rootRaw = typeof obj.root === 'object' && obj.root !== null ? obj.root as Record<string, unknown> : {}
  const workersRaw = Array.isArray(obj.workers) ? obj.workers : []

  return {
    name: typeof obj.name === 'string' ? obj.name : 'preset',
    description: typeof obj.description === 'string' ? obj.description : '',
    root: normalizeSlot(rootRaw, legacyDir),
    workers: workersRaw
      .filter((w): w is Record<string, unknown> => typeof w === 'object' && w !== null)
      .map(w => normalizeSlot(w, legacyDir)),
    working_dir_pattern: legacyDir || undefined,
    created_at: typeof obj.created_at === 'string' ? obj.created_at : new Date().toISOString(),
    updated_at: typeof obj.updated_at === 'string' ? obj.updated_at : new Date().toISOString(),
  }
}

interface PresetEntry {
  file: string
  filePath: string
  preset: Preset
}

function isEnoent(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: unknown }).code === 'ENOENT'
}

function readPresetEntries(opts: { ignoreReadErrors?: boolean } = {}): PresetEntry[] {
  const dir = presetsDir()
  if (!existsSync(dir)) return []
  let files: string[]
  try {
    files = readdirSync(dir)
  } catch (err) {
    if (opts.ignoreReadErrors || isEnoent(err)) return []
    throw err
  }
  const entries: PresetEntry[] = []
  for (const file of files.filter(f => f.endsWith('.json')).sort()) {
    const filePath = join(dir, file)
    let raw: string
    try {
      raw = readFileSync(filePath, 'utf-8')
    } catch (err) {
      if (opts.ignoreReadErrors || isEnoent(err)) continue
      throw err
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch (err) {
      if (err instanceof SyntaxError) continue
      throw err
    }
    const preset = normalizePreset(parsed)
    if (preset) entries.push({ file, filePath, preset })
  }
  return entries
}

function resolvePresetEntry(name: string): PresetEntry | null {
  const matches = readPresetEntries().filter(entry => entry.preset.name === name)
  if (matches.length === 0) return null
  if (matches.length > 1) {
    throw new Error(`ambiguous preset name "${name}": matched ${matches.map(m => m.file).join(', ')}`)
  }
  return matches[0]!
}

export function listPresets(): Preset[] {
  return readPresetEntries({ ignoreReadErrors: true })
    .map(entry => entry.preset)
    .sort((a, b) => {
      const left = a.name.toLowerCase()
      const right = b.name.toLowerCase()
      if (left !== right) return left < right ? -1 : 1
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    })
}

export function loadPreset(name: string): Preset | null {
  return resolvePresetEntry(name)?.preset ?? null
}

export function savePreset(tree: Preset): void {
  const existing = resolvePresetEntry(tree.name)
  atomicWrite(existing?.filePath ?? join(presetsDir(), `${tree.name}.json`), tree)
}

export function deletePreset(name: string): void {
  const entry = resolvePresetEntry(name)
  if (!entry) return
  try {
    unlinkSync(entry.filePath)
  } catch (err) {
    if (isEnoent(err)) return
    throw err
  }
}

// Filesystem-safe preset name: presets are stored as <name>.json under the presets
// dir, so restrict a user-supplied name to characters that cannot traverse paths.
function sanitizePresetName(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 64)
}

function slotWorkingDir(agentWorkingDir: string, runWorkingDir: string): string {
  const agentDir = agentWorkingDir.trim()
  if (!agentDir) return ''
  const runDir = runWorkingDir.trim()
  if (runDir && (agentDir === runDir || resolve(agentDir) === resolve(runDir))) {
    return ''
  }
  return agentDir
}

function agentToSlot(agent: AgentRecord, runWorkingDir: string): PresetSlot {
  // Every launch field except extra_args carries over verbatim. Records written
  // before auth_mode/effort were stored read as 'default'. A working_dir that
  // matches the source run is stored empty so starting the preset with a new
  // base directory applies to inherited slots while preserving explicit overrides.
  return {
    nickname_template: agent.nickname,
    provider: agent.provider,
    model: agent.model,
    auth_mode: normalizeAuthMode(agent.auth_mode),
    effort: normalizeEffort(agent.effort),
    initial_prompt: agent.task,
    working_dir: slotWorkingDir(agent.working_dir, runWorkingDir),
    permissions: agent.permissions,
    rc_enabled: agent.rc_enabled,
  }
}

// Capture a live run's agents into a reusable preset: the run's root agent becomes
// the preset root and the remaining windowed agents become workers in start order.
// Agents that have already ended are left out, so starting the preset does not
// resurrect them. Re-saving under an existing name keeps its created_at. Throws on
// an empty name or a run with no capturable (non-headless, still-running) agents.
export function savePresetFromRun(runId: string, name: string, description = ''): Preset {
  const presetName = sanitizePresetName(name)
  if (!presetName) throw new Error('preset name is required')
  const run = readRun(runId)
  const agents = listAgents(run.id).filter(agent => !agent.headless && agent.ended_at === null)
  if (agents.length === 0) throw new Error('run has no agents to save as a preset')
  const root = agents.find(agent => agent.role === 'root') ?? agents[0]!
  const workers = agents.filter(agent => agent !== root)
  const existing = loadPreset(presetName)
  const now = nowIso()
  const tree: Preset = {
    name: presetName,
    description,
    root: agentToSlot(root, run.working_dir),
    workers: workers.map(worker => agentToSlot(worker, run.working_dir)),
    created_at: existing?.created_at ?? now,
    updated_at: now,
  }
  savePreset(tree)
  return tree
}
