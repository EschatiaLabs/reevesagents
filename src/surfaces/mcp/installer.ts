// Attach or detach the reevesagents MCP server to the local AI CLIs that can
// host it. Each CLI keeps its own MCP config, so we only call that CLI's own
// `mcp add` / `mcp remove` / `mcp list` and never edit the user's config files by
// hand. The attached command is the reevesagents launcher resolved to an
// absolute node + entry path, so a host CLI can start the server even when its
// own launch environment does not carry the user's interactive PATH.

import { execFileSync, spawnSync } from 'node:child_process'
import { realpathSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { stripVTControlCharacters } from 'node:util'
import { join, dirname } from 'node:path'
import { PROVIDER_REGISTRY } from '../../core/provider-registry.js'
import { normalizeProvider } from '../../core/providers.js'
import type { Provider } from '../../core/types.js'
import type { ToolSet } from './server.js'

const SERVER_NAME = 'reevesagents'
const SERVER_BIN = 'reevesagents'
const SERVER_ARG = 'mcp'
const MGMT_TIMEOUT_MS = 15_000
// Cap for the read-only `mcp list` status probe. Kept generous because some hosts
// (Claude Code) health-check every configured MCP server when listing, so with a
// handful of slow remote servers the list can take well over 5s; too short a cap
// made an attached reevesagents read as "detached".
const STATUS_TIMEOUT_MS = 20_000
const VERIFY_TIMEOUT_MS = 20_000

// OpenCode keeps its MCP servers in the global config. Current versions expose
// non-interactive `mcp add`/`mcp list` (and some builds `mcp remove`) commands; we
// use those when available and only edit the config file directly for older
// versions without them.
function opencodeConfigPath(): string {
  // REEVES_HOME overrides the real home for tests/sandboxes, matching the skills
  // installer; unset in normal use so it resolves to $XDG_CONFIG_HOME/opencode when
  // that is set (as OpenCode does), else ~/.config/opencode.
  const base = process.env.REEVES_HOME || homedir()
  const dir = !process.env.REEVES_HOME && process.env.XDG_CONFIG_HOME
    ? join(process.env.XDG_CONFIG_HOME, 'opencode')
    : join(base, '.config', 'opencode')
  const jsonc = join(dir, 'opencode.jsonc')
  const json = join(dir, 'opencode.json')
  if (existsSync(json)) return json
  if (existsSync(jsonc)) return jsonc
  return json
}

// Read a host's JSON config as an object. Returns {} when the file is missing.
// Throws (caught by callers) when the file exists but is not strict JSON, e.g. it
// carries JSONC comments; we refuse to rewrite what we cannot parse safely.
function readJsonConfig(path: string): Record<string, unknown> {
  if (!existsSync(path)) return {}
  const raw = readFileSync(path, 'utf-8').trim()
  if (!raw) return {}
  try {
    return JSON.parse(raw) as Record<string, unknown>
  } catch {
    // Parser messages can quote secrets from the config.
    throw new Error(`${path} is not valid JSON`)
  }
}

function opencodeMcpEntry(cmd: LaunchCmd): Record<string, unknown> {
  return { type: 'local', command: [cmd.command, ...cmd.args], enabled: true }
}

// OpenCode v1 stores servers at `mcp.<name>`; v2 stores them at `mcp.servers.<name>`.
// Return the map that holds them (creating it only for attach), or throw when the
// config shape is not one we can edit without destroying data.
function opencodeServers(cfg: Record<string, unknown>, create: boolean): { map: Record<string, unknown>; v2: boolean } | null {
  if (!('mcp' in cfg) || cfg.mcp === undefined) {
    if (!create) return null
    const map: Record<string, unknown> = {}
    cfg.mcp = map
    return { map, v2: false }
  }
  if (typeof cfg.mcp !== 'object' || cfg.mcp === null || Array.isArray(cfg.mcp)) {
    throw new Error('unsupported OpenCode config shape (mcp is not an object)')
  }
  const mcp = cfg.mcp as Record<string, unknown>
  if ('servers' in mcp) {
    if (typeof mcp.servers !== 'object' || mcp.servers === null || Array.isArray(mcp.servers)) {
      throw new Error('unsupported OpenCode config shape (mcp.servers is not an object)')
    }
    return { map: mcp.servers as Record<string, unknown>, v2: true }
  }
  return { map: mcp, v2: false }
}

// Read the config instead of asking the CLI: the config is fast and it tells us
// whether the entry is switched off (`enabled: false` in v1, `disabled: true` in
// v2), which `opencode mcp list` still names. Only an unreadable config (JSONC
// comments, bad shape) falls back to the CLI status probe.
function opencodeConfigState(): 'attached' | 'disabled' | 'absent' | 'unreadable' {
  try {
    const cfg = readJsonConfig(opencodeConfigPath())
    if (Array.isArray(cfg)) return 'unreadable'
    const found = opencodeServers(cfg, false)
    if (!found || !(SERVER_NAME in found.map)) return 'absent'
    const entry = found.map[SERVER_NAME] as { enabled?: unknown; disabled?: unknown } | undefined
    // OpenCode does not load an entry with `enabled: false` (v1) or `disabled: true` (v2).
    return (found.v2 ? entry?.disabled !== true : entry?.enabled !== false) ? 'attached' : 'disabled'
  } catch {
    return 'unreadable'
  }
}

function opencodeAttached(): boolean {
  return opencodeConfigState() === 'attached'
}

function opencodeAttach(cmd: LaunchCmd): void {
  const path = opencodeConfigPath()
  const cfg = readJsonConfig(path)
  if (Array.isArray(cfg)) throw new Error('unsupported OpenCode config shape')
  if (!cfg.$schema) cfg.$schema = 'https://opencode.ai/config.json'
  const found = opencodeServers(cfg, true)!
  found.map[SERVER_NAME] = found.v2
    ? { type: 'local', command: [cmd.command, ...cmd.args] }
    : opencodeMcpEntry(cmd)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, 'utf-8')
}

function opencodeDetach(): void {
  const path = opencodeConfigPath()
  if (!existsSync(path)) return
  const cfg = readJsonConfig(path)
  if (Array.isArray(cfg)) throw new Error('unsupported OpenCode config shape')
  const found = opencodeServers(cfg, false)
  if (!found || !(SERVER_NAME in found.map)) return
  delete found.map[SERVER_NAME]
  writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, 'utf-8')
}

// Probe the installed OpenCode binary's help output for the non-interactive MCP
// commands. Older versions only have an interactive `mcp add`, so their help
// lacks the `--global` / `--` command-separator flags and `mcp remove`.
interface OpencodeMcpCommands {
  add: boolean
  list: boolean
  remove: boolean
  global: boolean
}

// Capture both stdout and stderr for a short-lived host CLI probe. OpenCode
// prints its help on stderr (with an empty stdout) even on error, while Gemini
// CLI (0.59+/0.64+) prints `mcp list` to stderr with exit code 0.
function captureOutput(bin: string, args: string[], requireSuccess = false): string | undefined {
  try {
    const result = spawnSync(bin, args, {
      encoding: 'utf8',
      timeout: STATUS_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    if (requireSuccess && (result.error || result.status !== 0)) return undefined
    return `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  } catch {
    return requireSuccess ? undefined : ''
  }
}

function helpText(bin: string, args: string[]): string {
  return captureOutput(bin, args) ?? ''
}

// Match a subcommand only where help lists it as a command line, so prose such as
// "remove OAuth credentials" in another command's description does not count.
function hasMcpCommand(help: string, name: string): boolean {
  return new RegExp(`^\\s*(?:opencode\\s+mcp\\s+)?${name}\\b`, 'm').test(help)
}

function opencodeCommands(bin: string): OpencodeMcpCommands {
  const mcpHelp = helpText(bin, ['mcp', '--help'])
  if (!hasMcpCommand(mcpHelp, 'add')) return { add: false, list: false, remove: false, global: false }
  const addHelp = helpText(bin, ['mcp', 'add', '--help'])
  const add = /--global\b/.test(addHelp) || /--url\b/.test(addHelp) || /--(?=\s|$)/.test(addHelp)
  return {
    add,
    list: add && hasMcpCommand(mcpHelp, 'list'),
    remove: add && hasMcpCommand(mcpHelp, 'remove'),
    // `--global` only exists in some builds; pass it only when help lists it.
    global: add && /--global\b/.test(addHelp),
  }
}

// File-based attach ops for a host with no scriptable `mcp add`.
export interface HostFileOps {
  attach: (_cmd: LaunchCmd) => void
  detach: () => void
  attached: () => boolean
}

// Kimi Code (the successor to the legacy Kimi CLI) has no `kimi mcp add` subcommand;
// it reads MCP servers from ~/.kimi-code/mcp.json and from installed plugins. The
// `kimi` binary can be either tool, so we detect Kimi Code at runtime and, for it,
// attach via the config file (like OpenCode) instead of the legacy CLI commands.
function kimiCodeHome(): string {
  // REEVES_HOME is the sandbox override tests/sandboxes set; it wins so a test
  // never reads the real ~/.kimi-code. Otherwise honor Kimi Code's own
  // KIMI_CODE_HOME, then default to ~/.kimi-code.
  if (process.env.REEVES_HOME) return join(process.env.REEVES_HOME, '.kimi-code')
  return process.env.KIMI_CODE_HOME || join(homedir(), '.kimi-code')
}

// True when the `kimi` on PATH is Kimi Code, not the legacy Kimi CLI. Legacy prints
// "kimi, version X"; Kimi Code prints a bare semver. Returns false (legacy path)
// when the binary is missing or its version cannot be read.
function isKimiCode(bin: string): boolean {
  try {
    const out = execFileSync(bin, ['--version'], {
      encoding: 'utf8',
      timeout: STATUS_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    return out !== '' && !/^kimi,/i.test(out)
  } catch {
    return false
  }
}

function kimiCodePluginAttached(): boolean {
  try {
    const installed = JSON.parse(readFileSync(join(kimiCodeHome(), 'plugins', 'installed.json'), 'utf-8')) as { plugins?: Array<{ id?: string; enabled?: boolean }> }
    return Array.isArray(installed.plugins) && installed.plugins.some(p => p.id === SERVER_NAME && p.enabled !== false)
  } catch {
    return false
  }
}

function kimiCodeMcpPath(): string {
  return join(kimiCodeHome(), 'mcp.json')
}

function kimiCodeMcpAttached(): boolean {
  try {
    const servers = readJsonConfig(kimiCodeMcpPath()).mcpServers as Record<string, unknown> | undefined
    return !!servers && typeof servers === 'object' && SERVER_NAME in servers
  } catch {
    return false
  }
}

const KIMI_CODE_FILE_OPS: HostFileOps = {
  attached: () => kimiCodePluginAttached() || kimiCodeMcpAttached(),
  attach: cmd => {
    // The reevesagents plugin already provides the server; do not also add it to
    // mcp.json or Kimi Code would load two servers named reevesagents.
    if (kimiCodePluginAttached()) return
    const path = kimiCodeMcpPath()
    const cfg = readJsonConfig(path)
    const servers = (typeof cfg.mcpServers === 'object' && cfg.mcpServers !== null ? cfg.mcpServers : {}) as Record<string, unknown>
    servers[SERVER_NAME] = { command: cmd.command, args: cmd.args }
    cfg.mcpServers = servers
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, 'utf-8')
  },
  detach: () => {
    const path = kimiCodeMcpPath()
    if (!existsSync(path)) return
    const cfg = readJsonConfig(path)
    const servers = cfg.mcpServers as Record<string, unknown> | undefined
    if (servers && SERVER_NAME in servers) {
      delete servers[SERVER_NAME]
      writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, 'utf-8')
    }
  },
}

// The absolute command a host CLI runs to launch our MCP server over stdio.
export interface LaunchCmd {
  command: string
  args: string[]
}

// Resolve the MCP launcher to an absolute, PATH-independent command. The bare
// `reevesagents` name only resolves when the host CLI's launch environment
// happens to carry the user's PATH; a version-manager or GUI-launched host
// often does not, which is the classic "attached but never starts" failure.
// Preference: the exact node + entry currently running, then the absolute
// reevesagents bin on PATH, then the bare name as a last resort. The core tool
// set is persisted as a flag on that command; full adds nothing.
export function resolveLaunchCmd(entry: string | undefined = process.argv[1], tools: ToolSet = 'full'): LaunchCmd {
  const serverArgs = tools === 'core' ? [SERVER_ARG, '--tools', 'core'] : [SERVER_ARG]
  if (entry) {
    try {
      const real = realpathSync(entry)
      if (/\.[cm]?js$/.test(real)) return { command: process.execPath, args: [real, ...serverArgs] }
    } catch {
      // fall through to PATH resolution
    }
  }
  try {
    const lookup = process.platform === 'win32' ? 'where' : 'which'
    const abs = (execFileSync(lookup, [SERVER_BIN], { encoding: 'utf8' }).split(/\r?\n/)[0] ?? '').trim()
    if (abs) return { command: abs, args: serverArgs }
  } catch {
    // fall through to the bare name
  }
  return { command: SERVER_BIN, args: serverArgs }
}

// A provider CLI that can host an MCP server. Its binary and display name come
// from the provider registry (the single source of truth); only the per-CLI
// `mcp add` argument shape and the `mcp remove` / `mcp list` lists live here.
// `add` takes the resolved launcher so the absolute command is baked into that
// CLI's own `mcp add` call. `add` is undefined for CLIs we cannot drive without
// an interactive prompt; those are reported as manual.
interface HostCli {
  provider: Provider
  add?: (_cmd: LaunchCmd) => string[]
  remove?: string[]
  list: string[]
  // File-based attach for a host with no scriptable `mcp add` (OpenCode). When
  // set, attach/detach/status edit and read the host's config file directly
  // instead of shelling out to the host CLI, so the host is no longer "manual".
  file?: HostFileOps
}

const HOSTS: HostCli[] = [
  {
    provider: 'grok',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--scope', 'user', '--transport', 'stdio', '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME, '--scope', 'user'],
    list: ['mcp', 'list', '--json'],
  },
  {
    provider: 'cc',
    // Claude Code defaults a new server to `local` (this directory only); pin
    // `user` so one attach covers every project on the machine.
    add: cmd => ['mcp', 'add', SERVER_NAME, '-s', 'user', '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'codex',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'kimi',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'qwen',
    // qwen (a gemini-cli fork) takes `<commandOrUrl> [args...]` with no `--`
    // separator, and already defaults its scope to `user`.
    add: cmd => ['mcp', 'add', SERVER_NAME, cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'agy',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'hermes',
    // hermes takes --command and a variadic --args, so the entry path and `mcp`
    // both ride on one --args.
    add: cmd => ['mcp', 'add', SERVER_NAME, '--command', cmd.command, '--args', ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'gemini',
    // gemini requires `<command> [args...]` before any `--`, and defaults both
    // `add` and `remove` to `project` scope; pin `user` on both.
    add: cmd => ['mcp', 'add', '--scope', 'user', SERVER_NAME, cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', '--scope', 'user', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    provider: 'kiro',
    // kiro-cli accepts flags only, calls the user scope `global`, and repeats
    // `--args` once per command argument.
    add: cmd => ['mcp', 'add', '--name', SERVER_NAME, '--scope', 'global', '--command', cmd.command, ...cmd.args.flatMap(arg => ['--args', arg])],
    remove: ['mcp', 'remove', '--name', SERVER_NAME, '--scope', 'global'],
    list: ['mcp', 'list'],
  },
  {
    provider: 'copilot',
    // copilot always writes the user config (no `--scope` flag).
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
  {
    // Current OpenCode drives its own config through `mcp add`/`mcp list`/`mcp remove`.
    // Older versions only have an interactive `mcp add`, so hostFileOps falls back to
    // editing its config JSON directly instead.
    provider: 'opencode',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
    file: { attach: opencodeAttach, detach: opencodeDetach, attached: opencodeAttached },
  },
]

function hostBin(host: HostCli): string {
  return PROVIDER_REGISTRY[host.provider].bin
}

function hostLabel(host: HostCli): string {
  return PROVIDER_REGISTRY[host.provider].displayName
}

// The file-based attach ops for a host, if any: OpenCode's when its CLI lacks the
// non-interactive commands, or Kimi Code's when the `kimi` binary turns out to be
// Kimi Code (detected at runtime). When this returns ops, attach/detach/status use
// them instead of the CLI path. `commands` is the OpenCode help probe result,
// computed once per operation so the CLI is not started again for every step.
function hostFileOps(host: HostCli, commands?: OpencodeMcpCommands): HostFileOps | undefined {
  if (host.provider === 'opencode') {
    const info = commands ?? opencodeCommands(hostBin(host))
    return info.add ? undefined : host.file
  }
  if (host.file) return host.file
  if (host.provider === 'kimi' && isKimiCode(hostBin(host))) return KIMI_CODE_FILE_OPS
  return undefined
}

// The `mcp add` argv for a host, including OpenCode's conditional `--global`.
function hostAddArgs(host: HostCli, cmd: LaunchCmd, commands?: OpencodeMcpCommands): string[] | undefined {
  if (host.provider === 'opencode') {
    const info = commands ?? opencodeCommands(hostBin(host))
    if (!info.add) return undefined
    const args = ['mcp', 'add', SERVER_NAME]
    if (info.global) args.push('--global')
    args.push('--', cmd.command, ...cmd.args)
    return args
  }
  return host.add?.(cmd)
}

// The `mcp remove` argv for a host when the installed version supports it.
function hostRemoveArgs(host: HostCli, commands?: OpencodeMcpCommands): string[] | undefined {
  if (host.provider === 'opencode') {
    const info = commands ?? opencodeCommands(hostBin(host))
    if (!info.remove) return undefined
    const args = ['mcp', 'remove', SERVER_NAME]
    if (info.global) args.push('--global')
    return args
  }
  return host.remove
}

export interface HostStatus {
  key: string
  bin: string
  label: string
  installed: boolean
  attached: boolean
  manual: boolean // true when we cannot attach/detach for the user automatically
}

export interface AttachResult {
  key: string
  label: string
  ok: boolean
  message: string
}

function isInstalled(bin: string): boolean {
  try {
    // Assumes `where`/`which` is on PATH (holds on a normal dev/user machine).
    execFileSync(process.platform === 'win32' ? 'where' : 'which', [bin], { stdio: 'pipe' })
    return true
  } catch {
    return false
  }
}

// Grok lists effective registrations, including project entries that shadow user
// entries. Refuse writes if the probe cannot establish whether a name exists.
function grokError(err: unknown): string {
  return err instanceof Error && err.message === 'could not read Grok MCP registrations'
    ? err.message : 'Grok MCP command failed'
}

function grokAttached(host: HostCli): boolean {
  try {
    const entries: unknown = JSON.parse(execFileSync(hostBin(host), host.list, { encoding: 'utf8', timeout: STATUS_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'] }))
    if (!Array.isArray(entries) || entries.some(entry => !entry || typeof entry.name !== 'string' || !['user', 'project'].includes(entry.scope))) {
      throw new Error('invalid list')
    }
    return entries.some(entry => entry.name === SERVER_NAME)
  } catch {
    throw new Error('could not read Grok MCP registrations')
  }
}

function isAttached(host: HostCli, commands?: OpencodeMcpCommands): boolean {
  try {
    if (host.provider === 'grok') return grokAttached(host)
    if (host.provider === 'opencode') {
      // Read the config first: it is fast and sees a switched-off entry. Only ask
      // the CLI when the config cannot be read (for example it has comments).
      const state = opencodeConfigState()
      if (state !== 'unreadable') return state === 'attached'
      const info = commands ?? opencodeCommands(hostBin(host))
      if (!info.add) return false
    }
    // Status probe only: cap it at STATUS_TIMEOUT_MS so a slow host does not stall
    // hosts/setup for the full management timeout.
    // Gemini CLI (0.59+/0.64+) prints `mcp list` to stderr with empty stdout;
    // require exit status 0 so unrelated error messages mentioning `reevesagents`
    // are never miscounted as attached.
    let out: string
    if (host.provider === 'gemini') {
      const captured = captureOutput(hostBin(host), host.list, true)
      if (captured === undefined) return false
      out = captured
    } else {
      out = execFileSync(hostBin(host), host.list, {
        encoding: 'utf8',
        timeout: STATUS_TIMEOUT_MS,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    }
    // Match the reevesagents name as a whole token, so a differently-named
    // sibling (e.g. reevesagents-foo) is never miscounted as attached.
    return /(?:^|[^-\w])reevesagents(?![-\w])/i.test(stripVTControlCharacters(out))
  } catch {
    return false
  }
}

function runHostCommand(host: HostCli, args: string[]): void {
  execFileSync(hostBin(host), args, {
    encoding: 'utf8',
    timeout: MGMT_TIMEOUT_MS,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

// Prefer the host CLI's own stderr (it explains why an add or remove failed)
// over the bare "command failed with exit code" message.
function cliError(err: unknown): string {
  const stderr = err && typeof err === 'object' ? (err as { stderr?: unknown }).stderr : undefined
  const text = typeof stderr === 'string'
    ? stderr.trim()
    : Buffer.isBuffer(stderr) ? stderr.toString('utf8').trim() : ''
  return text || (err instanceof Error ? err.message : String(err))
}

// Takes a host key or any provider alias ("claude", "claude-code"), as spawn does.
function findHost(key: string): HostCli {
  const provider = normalizeProvider(key)
  const host = HOSTS.find(item => item.provider === provider)
  if (!host) throw new Error(`Unknown CLI: ${key} (expected one of ${HOSTS.map(item => item.provider).join(', ')})`)
  return host
}

// One row per known host CLI: is it installed, is reevesagents currently
// attached, and can we drive it automatically (manual when add is undefined).
export function hostStatus(): HostStatus[] {
  return HOSTS.map(host => {
    const installed = isInstalled(hostBin(host))
    // Only probe OpenCode's help when its config cannot answer (unreadable or
    // JSONC comments). A readable config settles the status without starting the
    // CLI, which matters because the Agent Control screen calls hostStatus while
    // drawing.
    const state = installed && host.provider === 'opencode' ? opencodeConfigState() : undefined
    const commands = installed && host.provider === 'opencode' && state === 'unreadable'
      ? opencodeCommands(hostBin(host))
      : undefined
    const file = installed
      ? host.provider === 'opencode'
        ? (state === 'unreadable' && commands?.add ? undefined : host.file)
        : hostFileOps(host)
      : undefined
    return {
      key: host.provider,
      bin: hostBin(host),
      label: hostLabel(host),
      installed,
      attached: installed && (file ? file.attached() : isAttached(host, commands)),
      manual: host.add === undefined && host.file === undefined,
    }
  })
}

// Attach the reevesagents MCP server to one CLI by calling that CLI's own mcp add.
export function attach(cli: string, force = false, tools: ToolSet = 'full'): AttachResult {
  const host = findHost(cli)
  const key = host.provider
  const label = hostLabel(host)
  if (!host.add && !host.file) {
    return {
      key,
      label,
      ok: false,
      message: `${label} must be added manually: add a stdio MCP server named "${SERVER_NAME}" that runs reevesagents mcp`,
    }
  }
  if (!isInstalled(hostBin(host))) {
    return { key, label, ok: false, message: `${hostBin(host)} is not installed` }
  }
  const commands = host.provider === 'opencode' ? opencodeCommands(hostBin(host)) : undefined
  // File-based host (OpenCode, or Kimi Code detected at runtime): write its config
  // directly. force is a no-op since writing already overwrites any existing entry.
  const file = hostFileOps(host, commands)
  if (file) {
    try {
      file.attach(resolveLaunchCmd(undefined, tools))
      return { key, label, ok: true, message: force ? 'reattached' : 'attached' }
    } catch (err) {
      return { key, label, ok: false, message: `could not edit config (add it manually): ${cliError(err)}` }
    }
  }
  try {
    // force rewrites a stale registration (e.g. a pre-1.5.0 bare-name command that
    // this machine's PATH no longer resolves): remove the old entry first so the
    // CLI's own mcp add does not reject a duplicate name.
    if (host.provider === 'grok') {
      const attached = grokAttached(host)
      if (attached && !force) return { key, label, ok: true, message: 'already attached' }
    } else if (!force && isAttached(host, commands)) {
      return { key, label, ok: true, message: 'already attached' }
    }
    // A switched-off OpenCode entry in a readable config: turn it back on in place
    // instead of asking `mcp add`, which may refuse the existing name.
    if (host.provider === 'opencode' && opencodeConfigState() === 'disabled') {
      opencodeAttach(resolveLaunchCmd(undefined, tools))
      return { key, label, ok: true, message: force ? 'reattached' : 'attached' }
    }
    const remove = hostRemoveArgs(host, commands)
    if (force && remove && host.provider !== 'grok') {
      try { runHostCommand(host, remove) } catch { /* nothing to remove; fine */ }
    }
    // Reached only for CLI-based hosts (the file branch returned above), so add is set.
    const add = hostAddArgs(host, resolveLaunchCmd(undefined, tools), commands)
    if (!add) return { key, label, ok: false, message: `${label} must be added manually` }
    runHostCommand(host, add)
    return { key, label, ok: true, message: force ? 'reattached' : 'attached' }
  } catch (err) {
    return { key, label, ok: false, message: host.provider === 'grok' ? grokError(err) : cliError(err) }
  }
}

// Detach the reevesagents MCP server from one CLI by calling that CLI's mcp remove.
export function detach(cli: string): AttachResult {
  const host = findHost(cli)
  const key = host.provider
  const label = hostLabel(host)
  if (!host.remove && !host.file) {
    return { key, label, ok: false, message: `${label} must be removed manually` }
  }
  if (!isInstalled(hostBin(host))) {
    return { key, label, ok: false, message: `${hostBin(host)} is not installed` }
  }
  const commands = host.provider === 'opencode' ? opencodeCommands(hostBin(host)) : undefined
  const file = hostFileOps(host, commands)
  if (file) {
    try {
      file.detach()
      return { key, label, ok: true, message: 'detached' }
    } catch (err) {
      return { key, label, ok: false, message: host.provider === 'grok' ? grokError(err) : host.provider === 'opencode' ? opencodeDetachError(err) : cliError(err) }
    }
  }
  const remove = hostRemoveArgs(host, commands)
  if (!remove) {
    // OpenCode versions with `mcp add`/`mcp list` but no `mcp remove`: edit the
    // config only when its shape is supported; JSONC comments are left untouched.
    try {
      opencodeDetach()
      return { key, label, ok: true, message: 'detached' }
    } catch (err) {
      return { key, label, ok: false, message: opencodeDetachError(err) }
    }
  }
  try {
    runHostCommand(host, remove)
    return { key, label, ok: true, message: 'detached' }
  } catch (err) {
    return { key, label, ok: false, message: host.provider === 'grok' ? grokError(err) : cliError(err) }
  }
}

// Tell the user what to do when the OpenCode config cannot be edited safely (for
// example it has JSONC comments), instead of only reporting the parse failure.
function opencodeDetachError(err: unknown): string {
  const path = opencodeConfigPath()
  return `could not edit ${path} (${cliError(err)}). Remove the "${SERVER_NAME}" entry from that file by hand.`
}

// Attach to every installed CLI we can drive automatically. A host that is
// already attached is left alone and counted as success, so running this twice
// (or after a manual per-host attach) is safe and never surfaces a spurious
// "already exists" failure from the CLI's own mcp add.
export function attachAll(force = false, tools: ToolSet = 'full'): AttachResult[] {
  return HOSTS
    .filter(host => (host.add || host.file) && isInstalled(hostBin(host)))
    .map(host => {
      const commands = host.provider === 'opencode' ? opencodeCommands(hostBin(host)) : undefined
      const file = hostFileOps(host, commands)
      const attached = file ? file.attached() : isAttached(host, commands)
      if (!force && attached && host.provider !== 'grok') {
        return { key: host.provider, label: hostLabel(host), ok: true, message: 'already attached' }
      }
      return attach(host.provider, force, tools)
    })
}

export interface VerifyResult {
  ok: boolean
  detail: string
  toolCount?: number
}

// Actually launch the resolved MCP command and complete an MCP handshake. This
// proves a host CLI can start the server, not merely that a config entry was
// written. Because the command is absolute, "starts here" predicts "starts when
// the host launches it". Host-independent: the launched command is the same
// whichever CLI attached it.
export async function verifyServerLaunch(cmd: LaunchCmd = resolveLaunchCmd()): Promise<VerifyResult> {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  const client = new Client({ name: 'reevesagents-verify', version: '1' }, { capabilities: {} })
  const transport = new StdioClientTransport({ command: cmd.command, args: cmd.args, stderr: 'ignore' })
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out starting the MCP server')), VERIFY_TIMEOUT_MS)
    timer.unref?.()
  })
  try {
    await Promise.race([client.connect(transport), timeout])
    const listed = await Promise.race([client.listTools(), timeout])
    const toolCount = Array.isArray(listed.tools) ? listed.tools.length : 0
    return { ok: true, detail: `server started, ${toolCount} tools`, toolCount }
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) }
  } finally {
    if (timer) clearTimeout(timer)
    try { await client.close() } catch { /* child already gone */ }
  }
}

// The host CLI reads its MCP config at startup, so newly attached tools only
// appear after the user starts a fresh session.
export function restartHint(key: string): string {
  const host = HOSTS.find(item => item.provider === key)
  const label = host ? hostLabel(host) : key
  return `restart ${label} (start a new session) to load the reevesagents tools`
}
