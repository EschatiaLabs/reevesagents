// Attach or detach the reevesagents-win MCP server to the local AI CLIs that can
// host it. A Windows port of the unix src/surfaces/mcp/installer.ts: same structure (HOSTS
// table, attach/detach/hostStatus/attachAll, resolveLaunchCmd, verifyServerLaunch),
// with three Windows-specific changes:
//   1. bin discovery uses `where` (which resolves the .cmd shim) instead of `which`;
//   2. native executables run directly; .cmd/.bat shims use an explicitly quoted
//      cmd.exe command string (execFileSync cannot run a shim directly);
//   3. the registered server name is reevesagents-win, and the attach-detection
//      regex only matches reevesagents-win, so this package and the unix reevesagents
//      never mistake each other's registration for their own.
// On non-Windows the same code runs the host bin directly, which keeps the installer
// testable off Windows.

import { execFileSync, spawnSync, type SpawnSyncOptionsWithStringEncoding } from 'node:child_process'
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { PROVIDER_REGISTRY } from '../shared/provider-registry.js'
import type { Provider } from '../shared/types.js'

const SERVER_NAME = 'reevesagents-win'
const SERVER_BIN = 'reevesagents-win'
const SERVER_ARG = 'mcp'
const MGMT_TIMEOUT_MS = 15_000
// Shorter cap for the read-only `mcp list` status probe so hosts/setup do not hang
// for the full management timeout per slow host.
const STATUS_TIMEOUT_MS = 5_000
const VERIFY_TIMEOUT_MS = 20_000

const IS_WINDOWS = process.platform === 'win32'
const LOOKUP = IS_WINDOWS ? 'where' : 'which'

export interface LaunchCmd {
  command: string
  args: string[]
}

// Resolve a bin name to its absolute path via `where`/`which`, taking the first
// match (where can print several lines). Assumes `where`/`which` is on PATH, which
// holds on a normal dev/user machine (both ship with Windows and every unix).
function resolvePath(bin: string): string | null {
  try {
    const out = execFileSync(LOOKUP, [bin], { encoding: 'utf8' }).trim()
    const first = out.split(/\r?\n/).map(line => line.trim())
      .find(line => line !== '' && (!IS_WINDOWS || /\.(exe|com|cmd|bat)$/i.test(line)))
    return first ?? null
  } catch {
    return null
  }
}

// Resolve the MCP launcher to an absolute, PATH-independent command. This matters
// even more on Windows: a host CLI that spawns the bare `reevesagents-win` name (a
// .cmd shim) with execFile cannot start it, so prefer the exact node.exe + entry
// (.js) currently running, then a non-.cmd absolute bin on PATH, then the bare name.
export function resolveLaunchCmd(entry: string | undefined = process.argv[1]): LaunchCmd {
  if (entry) {
    try {
      const real = realpathSync(entry)
      if (/\.[cm]?js$/.test(real)) return { command: process.execPath, args: [real, SERVER_ARG] }
    } catch {
      // fall through to PATH resolution
    }
  }
  // On Windows `where reevesagents-win` resolves to the .cmd shim, which a host CLI
  // launching via execFile cannot start, so skip a .cmd path and fall back to the
  // bare name (a shell-based host can still resolve that).
  const abs = resolvePath(SERVER_BIN)
  if (abs && !/\.cmd$/i.test(abs)) return { command: abs, args: [SERVER_ARG] }
  return { command: SERVER_BIN, args: [SERVER_ARG] }
}

interface HostCli {
  provider: Provider
  add?: (_cmd: LaunchCmd) => string[]
  remove?: string[]
  list: string[]
}

// The per-CLI `mcp add` shapes are host-defined, not OS-defined, so they carry over
// unchanged from the unix installer.
const HOSTS: HostCli[] = [
  {
    provider: 'grok',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--scope', 'user', '--transport', 'stdio', '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME, '--scope', 'user'],
    list: ['mcp', 'list', '--json'],
  },
  {
    provider: 'cc',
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
    // Current OpenCode exposes non-interactive `mcp add`/`mcp list` (and some
    // builds `mcp remove`); older versions only have an interactive `mcp add`.
    // opencodeCommands() probes the installed binary and falls back to manual.
    provider: 'opencode',
    add: cmd => ['mcp', 'add', SERVER_NAME, '--', cmd.command, ...cmd.args],
    remove: ['mcp', 'remove', SERVER_NAME],
    list: ['mcp', 'list'],
  },
]

function hostBin(host: HostCli): string {
  return PROVIDER_REGISTRY[host.provider].bin
}

function hostLabel(host: HostCli): string {
  return PROVIDER_REGISTRY[host.provider].displayName
}

export interface HostStatus {
  key: string
  bin: string
  label: string
  installed: boolean
  attached: boolean
  manual: boolean
}

export interface AttachResult {
  key: string
  label: string
  ok: boolean
  message: string
}

function isInstalled(bin: string): boolean {
  return resolvePath(bin) !== null
}

interface OpencodeMcpCommands {
  add: boolean
  list: boolean
  remove: boolean
  global: boolean
}

// OpenCode prints its help on stderr (with an empty stdout), both on success and
// on error, so capture both streams. Mirrors runHostCommand's Windows shim path.
function opencodeHelp(host: HostCli, args: string[]): string {
  const options: SpawnSyncOptionsWithStringEncoding = { encoding: 'utf8', timeout: STATUS_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'pipe'] }
  try {
    const bin = hostBin(host)
    if (IS_WINDOWS) {
      const resolved = resolvePath(bin)
      if (!resolved) return ''
      if (!/\.(cmd|bat)$/i.test(resolved)) {
        const result = spawnSync(resolved, args, options)
        return `${result.stdout ?? ''}\n${result.stderr ?? ''}`
      }
      const tokens = [resolved, ...args]
      if (tokens.some(token => /[%!"\r\n]/.test(token))) return ''
      const command = '"' + tokens.map(token => `"${token}"`).join(' ') + '"'
      const shimOptions: SpawnSyncOptionsWithStringEncoding = { ...options, windowsVerbatimArguments: true }
      const result = spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/v:off', '/s', '/c', command], shimOptions)
      return `${result.stdout ?? ''}\n${result.stderr ?? ''}`
    }
    const result = spawnSync(bin, args, options)
    return `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  } catch {
    return ''
  }
}

// Probe the installed OpenCode binary for its non-interactive MCP commands.
// Older versions only have an interactive `mcp add`, whose help lacks the
// `--global` / `--` command-separator flags and `mcp remove`.
// Match a subcommand only where help lists it as a command line, so prose such as
// "remove OAuth credentials" in another command's description does not count.
function hasMcpCommand(help: string, name: string): boolean {
  return new RegExp(`^\\s*(?:opencode\\s+mcp\\s+)?${name}\\b`, 'm').test(help)
}

function opencodeCommands(host: HostCli): OpencodeMcpCommands {
  const mcpHelp = opencodeHelp(host, ['mcp', '--help'])
  if (!hasMcpCommand(mcpHelp, 'add')) return { add: false, list: false, remove: false, global: false }
  const addHelp = opencodeHelp(host, ['mcp', 'add', '--help'])
  const add = /--global\b/.test(addHelp) || /--url\b/.test(addHelp) || /--(?=\s|$)/.test(addHelp)
  return {
    add,
    list: add && hasMcpCommand(mcpHelp, 'list'),
    remove: add && hasMcpCommand(mcpHelp, 'remove'),
    // `--global` only exists in some builds; pass it only when help lists it.
    global: add && /--global\b/.test(addHelp),
  }
}

// OpenCode reads its MCP servers from the global config. Read that config first:
// it is fast and sees a switched-off entry (`enabled: false` in v1, `disabled:
// true` in v2) that `opencode mcp list` still names. Only an unreadable config
// (JSONC comments, bad shape) falls back to the CLI status probe.
function opencodeConfigPath(): string {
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

function opencodeState(): 'attached' | 'disabled' | 'absent' | 'unreadable' {
  try {
    const path = opencodeConfigPath()
    if (!existsSync(path)) return 'absent'
    const raw = readFileSync(path, 'utf-8').trim()
    if (!raw) return 'absent'
    let cfg: unknown
    try { cfg = JSON.parse(raw) } catch { return 'unreadable' }
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return 'unreadable'
    const mcp = (cfg as Record<string, unknown>).mcp
    if (mcp === undefined) return 'absent'
    if (!mcp || typeof mcp !== 'object' || Array.isArray(mcp)) return 'unreadable'
    const v2 = 'servers' in mcp
    const map = v2 ? (mcp as Record<string, unknown>).servers : mcp
    if (!map || typeof map !== 'object' || Array.isArray(map)) return 'unreadable'
    if (!(SERVER_NAME in map)) return 'absent'
    const entry = (map as Record<string, unknown>)[SERVER_NAME] as { enabled?: unknown; disabled?: unknown } | undefined
    return (v2 ? entry?.disabled !== true : entry?.enabled !== false) ? 'attached' : 'disabled'
  } catch {
    return 'unreadable'
  }
}

// Turn a switched-off entry back on in place (the config is readable strict JSON).
function opencodeEnable(): boolean {
  try {
    const path = opencodeConfigPath()
    const cfg = JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>
    const mcp = cfg.mcp as Record<string, unknown>
    const v2 = 'servers' in mcp
    const map = (v2 ? mcp.servers : mcp) as Record<string, { enabled?: unknown; disabled?: unknown }>
    const entry = map[SERVER_NAME]
    if (!entry || typeof entry !== 'object') return false
    if (v2) delete entry.disabled
    else entry.enabled = true
    writeFileSync(path, `${JSON.stringify(cfg, null, 2)}\n`, 'utf-8')
    return true
  } catch {
    return false
  }
}

function hostIsManual(host: HostCli, commands?: OpencodeMcpCommands): boolean {
  if (host.provider === 'opencode') return !(commands ?? opencodeCommands(host)).add
  return host.add === undefined
}

function hostIsDrivable(host: HostCli, commands?: OpencodeMcpCommands): boolean {
  if (host.provider === 'opencode') return (commands ?? opencodeCommands(host)).add
  return host.add !== undefined
}

function hostAddArgs(host: HostCli, cmd: LaunchCmd, commands?: OpencodeMcpCommands): string[] | undefined {
  if (host.provider === 'opencode') {
    const info = commands ?? opencodeCommands(host)
    if (!info.add) return undefined
    const args = ['mcp', 'add', SERVER_NAME]
    if (info.global) args.push('--global')
    args.push('--', cmd.command, ...cmd.args)
    return args
  }
  return host.add?.(cmd)
}

function hostRemoveArgs(host: HostCli, commands?: OpencodeMcpCommands): string[] | undefined {
  if (host.provider === 'opencode') {
    const info = commands ?? opencodeCommands(host)
    if (!info.remove) return undefined
    const args = ['mcp', 'remove', SERVER_NAME]
    if (info.global) args.push('--global')
    return args
  }
  return host.remove
}

// Native executables keep argv boundaries without a shell. Shims need one
// outer quote pair for cmd /s /c, separate from each quoted path/argument.
function runHostCommand(host: HostCli, args: string[], timeout = MGMT_TIMEOUT_MS): string {
  const bin = hostBin(host)
  const options: SpawnSyncOptionsWithStringEncoding = { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] }
  if (IS_WINDOWS) {
    const resolved = resolvePath(bin)
    if (!resolved) throw new Error(`${bin} is not installed`)
    if (!/\.(cmd|bat)$/i.test(resolved)) return execFileSync(resolved, args, options)
    // cmd expands percent variables even inside quotes; a shim can enable delayed
    // expansion itself. Refuse such paths instead of registering a changed value.
    const tokens = [resolved, ...args]
    if (tokens.some(token => /[%!"\r\n]/.test(token))) throw new Error('unsupported character in Windows MCP command')
    const command = '"' + tokens.map(token => `"${token}"`).join(' ') + '"'
    const shimOptions: SpawnSyncOptionsWithStringEncoding = { ...options, windowsVerbatimArguments: true }
    return execFileSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/v:off', '/s', '/c', command], shimOptions)
  }
  return execFileSync(bin, args, options)
}

// Grok lists effective registrations, including project entries that shadow user
// entries. Refuse writes if the probe cannot establish whether a name exists.
function grokError(err: unknown): string {
  return err instanceof Error && err.message === 'could not read Grok MCP registrations'
    ? err.message : 'Grok MCP command failed'
}

function grokAttached(host: HostCli): boolean {
  try {
    const entries: unknown = JSON.parse(runHostCommand(host, host.list, STATUS_TIMEOUT_MS))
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
      const state = opencodeState()
      if (state !== 'unreadable') return state === 'attached'
      if (!(commands ?? opencodeCommands(host)).add) return false
    }
    // Status probe only: cap it at STATUS_TIMEOUT_MS so a slow host does not stall
    // hosts/setup for the full management timeout.
    const out = runHostCommand(host, host.list, STATUS_TIMEOUT_MS)
    // Match reevesagents-win as a whole token. The negative lookahead means the unix
    // reevesagents (which lacks the -win suffix) is never counted as attached here,
    // and the unix installer's own /reevesagents(?![-\w])/i rejects reevesagents-win.
    return /reevesagents-win(?![-\w])/i.test(out)
  } catch {
    return false
  }
}

function cliError(err: unknown): string {
  const stderr = err && typeof err === 'object' ? (err as { stderr?: unknown }).stderr : undefined
  const text = typeof stderr === 'string'
    ? stderr.trim()
    : Buffer.isBuffer(stderr) ? stderr.toString('utf8').trim() : ''
  return text || (err instanceof Error ? err.message : String(err))
}

function findHost(key: string): HostCli {
  const host = HOSTS.find(item => item.provider === key)
  if (!host) throw new Error(`Unknown CLI: ${key}`)
  return host
}

export function hostStatus(): HostStatus[] {
  return HOSTS.map(host => {
    const installed = isInstalled(hostBin(host))
    // Only probe OpenCode's help when its config cannot answer (unreadable or
    // JSONC comments). A readable config settles the status without starting the
    // CLI, which matters because the Agent Control screen calls hostStatus while
    // drawing.
    const state = installed && host.provider === 'opencode' ? opencodeState() : undefined
    const commands = installed && host.provider === 'opencode' && state === 'unreadable'
      ? opencodeCommands(host)
      : undefined
    const manual = host.provider === 'opencode'
      ? (installed ? state === 'unreadable' && !commands!.add : !opencodeCommands(host).add)
      : host.add === undefined
    return {
      key: host.provider,
      bin: hostBin(host),
      label: hostLabel(host),
      installed,
      attached: installed && isAttached(host, commands),
      manual,
    }
  })
}

export function attach(key: string, force = false): AttachResult {
  const host = findHost(key)
  const label = hostLabel(host)
  const commands = host.provider === 'opencode' ? opencodeCommands(host) : undefined
  if (hostIsManual(host, commands)) {
    return {
      key,
      label,
      ok: false,
      message: host.provider === 'opencode'
        ? `${label} must be added manually: this OpenCode version has no non-interactive mcp add; add a stdio MCP server named "${SERVER_NAME}" that runs reevesagents-win mcp`
        : `${label} must be added manually: in OpenCode, add a stdio MCP server named "${SERVER_NAME}" that runs reevesagents-win mcp`,
    }
  }
  if (!isInstalled(hostBin(host))) {
    return { key, label, ok: false, message: `${hostBin(host)} is not installed` }
  }
  try {
    if (host.provider === 'grok') {
      const attached = grokAttached(host)
      if (attached && !force) return { key, label, ok: true, message: 'already attached' }
    } else if (!force && isAttached(host, commands)) {
      return { key, label, ok: true, message: 'already attached' }
    }
    // A switched-off OpenCode entry in a readable config: turn it back on in place
    // instead of asking `mcp add`, which may refuse the existing name.
    if (host.provider === 'opencode' && opencodeState() === 'disabled' && opencodeEnable()) {
      return { key, label, ok: true, message: 'attached' }
    }
    const remove = hostRemoveArgs(host, commands)
    if (force && remove && host.provider !== 'grok') {
      try { runHostCommand(host, remove) } catch { /* nothing to remove; fine */ }
    }
    const add = hostAddArgs(host, resolveLaunchCmd(), commands)
    if (!add) return { key, label, ok: false, message: `${label} must be added manually` }
    runHostCommand(host, add)
    return { key, label, ok: true, message: 'attached' }
  } catch (err) {
    return { key, label, ok: false, message: host.provider === 'grok' ? grokError(err) : cliError(err) }
  }
}

export function detach(key: string): AttachResult {
  const host = findHost(key)
  const label = hostLabel(host)
  const remove = hostRemoveArgs(host)
  if (!remove) {
    return {
      key,
      label,
      ok: false,
      message: host.provider === 'opencode'
        ? `${label} must be removed manually: this OpenCode version has no mcp remove command`
        : `${label} must be removed manually`,
    }
  }
  if (!isInstalled(hostBin(host))) {
    return { key, label, ok: false, message: `${hostBin(host)} is not installed` }
  }
  try {
    runHostCommand(host, remove)
    return { key, label, ok: true, message: 'detached' }
  } catch (err) {
    return { key, label, ok: false, message: host.provider === 'grok' ? grokError(err) : cliError(err) }
  }
}

// Attach to every installed CLI we can drive automatically. Already-attached hosts
// are left alone and counted as success, so running twice is safe.
export function attachAll(force = false): AttachResult[] {
  return HOSTS
    .filter(host => isInstalled(hostBin(host)) && hostIsDrivable(host))
    .map(host => {
      const commands = host.provider === 'opencode' ? opencodeCommands(host) : undefined
      if (host.provider !== 'grok' && isAttached(host, commands)) {
        return { key: host.provider, label: hostLabel(host), ok: true, message: 'already attached' }
      }
      return attach(host.provider, force)
    })
}

export interface VerifyResult {
  ok: boolean
  detail: string
  toolCount?: number
}

// Actually launch the resolved MCP command and complete an MCP handshake, proving a
// host CLI can start the server (the whole ballgame on Windows given .cmd and PATH
// pitfalls), not merely that a config entry was written.
export async function verifyServerLaunch(cmd: LaunchCmd = resolveLaunchCmd()): Promise<VerifyResult> {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js')
  const client = new Client({ name: 'reevesagents-win-verify', version: '1' }, { capabilities: {} })
  // Mark the spawned server as a throwaway handshake so it skips reconcile-on-start
  // and cannot archive a live session's runs. Carry the real env (minus undefined) so
  // the launcher resolves the same way a host CLI would.
  const verifyEnv: Record<string, string> = { REEVES_WIN_VERIFY: '1' }
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) verifyEnv[key] = value
  }
  const transport = new StdioClientTransport({ command: cmd.command, args: cmd.args, stderr: 'ignore', env: verifyEnv })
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

export function restartHint(key: string): string {
  const host = HOSTS.find(item => item.provider === key)
  const label = host ? hostLabel(host) : key
  return `restart ${label} (start a new session) to load the reevesagents-win tools`
}
