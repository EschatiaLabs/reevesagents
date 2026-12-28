import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Drive the installer without ever touching a real CLI: every execFileSync call
// (which / mcp list / mcp add / mcp remove) is routed through this single mock.
const execFileSync = vi.hoisted(() => vi.fn())
// OpenCode prints its `--help` output on stderr, so capability probes use spawnSync.
const spawnSync = vi.hoisted(() => vi.fn())

vi.mock('node:child_process', () => ({ execFileSync, spawnSync }))

// Import the module under test fresh after the mock is in place. The installer
// reads execFileSync lazily inside each function, so one import is enough.
async function loadInstaller() {
  return import('../src/surfaces/mcp/installer.js')
}

// A tiny fake host environment. `installed` lists the bins that `which` finds;
// `listOutput` maps a host bin to what its `mcp list` prints. Anything not
// described here behaves as not installed / empty list.
interface FakeEnv {
  installed: Set<string>
  listOutput: Record<string, string>
  // Optional stderr / exit status for `mcp list` probes using spawnSync (Gemini).
  listStderr?: Record<string, string>
  listStatus?: Record<string, number>
  // Help text keyed by "<bin> <args joined by space>", for capability probes.
  helpOutput?: Record<string, string>
  // Bins whose add/remove should throw, with the error to throw.
  failAdd?: Record<string, unknown>
  // When true, `kimi --version` reports Kimi Code (a bare semver) rather than the
  // legacy Kimi CLI ("kimi, version X").
  kimiCode?: boolean
}

function wireEnv(env: FakeEnv): void {
  execFileSync.mockImplementation((file: string, args: string[]) => {
    if ((file === 'which' || file === 'where')) {
      const bin = args[0]!
      // Honor the { encoding: 'utf8' } callers use (resolveLaunchCmd trims this).
      if (env.installed.has(bin)) return `/usr/bin/${bin}\n`
      throw new Error(`which: ${bin} not found`)
    }
    // Version probe: only `kimi` is version-checked, to tell Kimi Code from legacy.
    if (args[0] === '--version') {
      if (file === 'kimi') return env.kimiCode ? '0.29.1\n' : 'kimi, version 1.49.0\n'
      return ''
    }
    // From here `file` is a host bin and `args` is one of its mcp subcommands.
    const sub = args[1]
    if (sub === 'list') {
      return env.listOutput[file] ?? ''
    }
    if (sub === 'add') {
      const err = env.failAdd?.[file]
      if (err !== undefined) throw err
      return ''
    }
    if (sub === 'remove') {
      return ''
    }
    return ''
  })
  // Capability probes ask a host's help; OpenCode writes it to stderr with an
  // empty stdout, so the fake answers on stderr the same way. Gemini's `mcp list`
  // also uses spawnSync so stderr-only listings and exit status can be tested.
  spawnSync.mockImplementation((file: string, args: string[]) => {
    if (args[0] === 'mcp' && args[1] === 'list') {
      return {
        stdout: env.listOutput[file] ?? '',
        stderr: env.listStderr?.[file] ?? '',
        status: env.listStatus?.[file] ?? 0,
      }
    }
    return {
      stdout: '',
      stderr: env.helpOutput?.[`${file} ${args.join(' ')}`] ?? '',
      status: 0,
    }
  })
}

beforeEach(() => {
  execFileSync.mockReset()
  spawnSync.mockReset()
})

describe('mcp installer', () => {
  describe('hostStatus', () => {
    it('reports a drivable host as installed and attached when its mcp list shows reevesagents', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents: reevesagents mcp - ✓ Connected' },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc).toMatchObject({
        key: 'cc',
        bin: 'claude',
        label: 'Claude Code',
        installed: true,
        attached: true,
        manual: false,
      })
    })

    it('reports a host as not installed and not attached when which fails', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.installed).toBe(false)
      expect(cc.attached).toBe(false)
    })

    it('reports installed but not attached when mcp list does not mention reevesagents', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'some-other-server: foo - ✓ Connected' },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.installed).toBe(true)
      expect(cc.attached).toBe(false)
    })

    it('marks opencode as drivable via its config file (not manual)', async () => {
      wireEnv({
        installed: new Set(['opencode']),
        listOutput: { opencode: 'reevesagents: reevesagents mcp' },
      })
      const { hostStatus } = await loadInstaller()

      const opencode = hostStatus().find(h => h.key === 'opencode')!
      expect(opencode.manual).toBe(false)
      expect(opencode.installed).toBe(true)
    })

    it('marks every host as manual:false', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { hostStatus } = await loadInstaller()

      const drivable = hostStatus()
      expect(drivable.map(h => h.manual)).toEqual(drivable.map(() => false))
    })

    it('never marks a host attached when it is not installed even if list would match', async () => {
      // which fails, so isAttached must not be consulted / must not flip attached.
      wireEnv({
        installed: new Set(),
        listOutput: { claude: 'reevesagents: reevesagents mcp' },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.installed).toBe(false)
      expect(cc.attached).toBe(false)
    })
  })

  describe('isAttached regex coverage', () => {
    it('recognizes a real server name surrounded by terminal colors', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: '\u001b[32mreevesagents\u001b[0m: server - Connected' },
      })
      const { hostStatus } = await loadInstaller()
      expect(hostStatus().find(host => host.key === 'cc')!.attached).toBe(true)
    })

    it.each(['myreevesagents', 'other-reevesagents', '_reevesagents'])('does not count %s as attached', async name => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: `${name}: some other server - ✓ Connected` },
      })
      const { hostStatus } = await loadInstaller()
      expect(hostStatus().find(host => host.key === 'cc')!.attached).toBe(false)
    })

    it('does NOT count a reevesagents-prefixed sibling as attached', async () => {
      // A differently-named sibling whose name only differs by a suffix (here
      // reevesagents-extras) must be rejected by the negative lookahead in the
      // isAttached regex, so it never counts as a token match.
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents-extras: some other server - ✓ Connected' },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.attached).toBe(false)
    })

    it('counts a real reevesagents entry as attached', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents: reevesagents mcp - ✓ Connected' },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.attached).toBe(true)
    })

    it('counts reevesagents as attached even when a prefixed sibling is also listed', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: {
          claude: [
            'reevesagents-extras: some other server - ✓ Connected',
            'reevesagents: reevesagents mcp - ✓ Connected',
          ].join('\n'),
        },
      })
      const { hostStatus } = await loadInstaller()

      const cc = hostStatus().find(h => h.key === 'cc')!
      expect(cc.attached).toBe(true)
    })
  })

  describe('attach', () => {
    // The launcher is resolved at attach time to an absolute node + entry (or an
    // absolute bin), so assert each host's argv SHAPE, not the exact paths.
    function addArgv(bin: string): string[] {
      return execFileSync.mock.calls.find(c => c[0] === bin && c[1]?.[1] === 'add')![1]
    }

    it('pins user scope and uses the -- separator for Claude Code', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' })
      const argv = addArgv('claude')
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
      expect(argv[argv.indexOf('-s') + 1]).toBe('user')
      expect(argv).toContain('--')
      expect(argv[argv.length - 1]).toBe('mcp')
    })

    it('uses the -- separator and no scope flag for codex and kimi', async () => {
      const { attach } = await loadInstaller()
      for (const bin of ['codex', 'kimi'] as const) {
        execFileSync.mockReset()
        wireEnv({ installed: new Set([bin]), listOutput: {} })
        expect(attach(bin).ok).toBe(true)
        const argv = addArgv(bin)
        expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
        expect(argv).toContain('--')
        expect(argv).not.toContain('-s')
        expect(argv[argv.length - 1]).toBe('mcp')
      }
    })

    it('uses a positional command with no -- separator for qwen', async () => {
      wireEnv({ installed: new Set(['qwen']), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(attach('qwen').ok).toBe(true)
      const argv = addArgv('qwen')
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
      expect(argv).not.toContain('--')
      expect(argv[argv.length - 1]).toBe('mcp')
    })

    it('uses the -- separator and no scope flag for agy (Antigravity CLI)', async () => {
      wireEnv({ installed: new Set(['agy']), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(attach('agy').ok).toBe(true)
      const argv = addArgv('agy')
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
      expect(argv).toContain('--')
      expect(argv).not.toContain('-s')
      expect(argv[argv.length - 1]).toBe('mcp')
    })

    it('uses --command / --args for hermes', async () => {
      wireEnv({ installed: new Set(['hermes']), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(attach('hermes').ok).toBe(true)
      const argv = addArgv('hermes')
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents'])
      expect(argv).toContain('--command')
      expect(argv).toContain('--args')
      expect(argv[argv.length - 1]).toBe('mcp')
    })

    it('attaches opencode by writing its config file (no CLI add call)', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const { attach } = await loadInstaller()

      const result = attach('opencode')
      expect(result.ok).toBe(true)
      // File-based: the config now advertises the reevesagents MCP server, and
      // no `opencode mcp add` command was ever shelled out.
      const cfgPath = join(process.env.REEVES_HOME!, '.config', 'opencode', 'opencode.json')
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf-8'))
      expect(cfg.mcp.reevesagents.type).toBe('local')
      expect(cfg.mcp.reevesagents.command.at(-1)).toBe('mcp')
      // No actual `mcp add` call (capability probes use `--help`).
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode' && c[1]?.[1] === 'add' && !c[1].includes('--help'))).toBe(false)
    })

    it('opencode attach preserves existing config and detach removes only its entry', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const dir = join(process.env.REEVES_HOME!, '.config', 'opencode')
      mkdirSync(dir, { recursive: true })
      const cfgPath = join(dir, 'opencode.json')
      writeFileSync(cfgPath, JSON.stringify({ theme: 'dark', mcp: { other: { type: 'local', command: ['x'] } } }), 'utf-8')
      const { attach, detach, hostStatus } = await loadInstaller()

      attach('opencode')
      let cfg = JSON.parse(readFileSync(cfgPath, 'utf-8'))
      expect(cfg.theme).toBe('dark')                       // unrelated key preserved
      expect(cfg.mcp.other).toBeTruthy()                   // other MCP server preserved
      expect(cfg.mcp.reevesagents.enabled).toBe(true)
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)

      detach('opencode')
      cfg = JSON.parse(readFileSync(cfgPath, 'utf-8'))
      expect(cfg.mcp.reevesagents).toBeUndefined()         // only our entry removed
      expect(cfg.mcp.other).toBeTruthy()
      expect(cfg.theme).toBe('dark')
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(false)
    })

    it('reports a disabled opencode entry as detached and enables it on re-attach', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const dir = join(process.env.REEVES_HOME!, '.config', 'opencode')
      mkdirSync(dir, { recursive: true })
      const cfgPath = join(dir, 'opencode.json')
      writeFileSync(cfgPath, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['reevesagents', 'mcp'], enabled: false } },
      }), 'utf-8')
      const { attach, hostStatus } = await loadInstaller()

      // OpenCode never loads a disabled server, so the host is not usable.
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(false)

      attach('opencode')
      expect(JSON.parse(readFileSync(cfgPath, 'utf-8')).mcp.reevesagents.enabled).toBe(true)
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
    })

    it('still reports an opencode entry as attached when enabled is true or absent', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const dir = join(process.env.REEVES_HOME!, '.config', 'opencode')
      mkdirSync(dir, { recursive: true })
      const cfgPath = join(dir, 'opencode.json')
      const { hostStatus } = await loadInstaller()

      writeFileSync(cfgPath, JSON.stringify({ mcp: { reevesagents: { type: 'local', command: ['x'], enabled: true } } }), 'utf-8')
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)

      // OpenCode's default is on, so an entry that never says is attached too.
      writeFileSync(cfgPath, JSON.stringify({ mcp: { reevesagents: { type: 'local', command: ['x'] } } }), 'utf-8')
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
    })

    describe('opencode config dir', () => {
      // test/setup.ts sets REEVES_HOME, which wins over XDG_CONFIG_HOME, so these
      // cases clear it and point the home and XDG dirs at temp dirs instead.
      const keys = ['REEVES_HOME', 'XDG_CONFIG_HOME', 'HOME', 'USERPROFILE'] as const
      let saved: Record<string, string | undefined>
      let tmp: string
      beforeEach(() => {
        saved = Object.fromEntries(keys.map(k => [k, process.env[k]]))
        tmp = mkdtempSync(join(tmpdir(), 'reeves-opencode-xdg-'))
        delete process.env.REEVES_HOME
        delete process.env.XDG_CONFIG_HOME
        process.env.HOME = join(tmp, 'home')
        process.env.USERPROFILE = join(tmp, 'home')
      })
      afterEach(() => {
        for (const k of keys) {
          if (saved[k] === undefined) delete process.env[k]
          else process.env[k] = saved[k]
        }
        rmSync(tmp, { recursive: true, force: true })
      })

      it('uses $XDG_CONFIG_HOME/opencode when XDG_CONFIG_HOME is set', async () => {
        process.env.XDG_CONFIG_HOME = join(tmp, 'xdg')
        wireEnv({ installed: new Set(['opencode']), listOutput: {} })
        const { attach, hostStatus } = await loadInstaller()

        expect(attach('opencode').ok).toBe(true)
        expect(existsSync(join(tmp, 'xdg', 'opencode', 'opencode.json'))).toBe(true)
        expect(existsSync(join(tmp, 'home', '.config', 'opencode', 'opencode.json'))).toBe(false)
        expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
      })

      it('falls back to ~/.config/opencode when XDG_CONFIG_HOME is unset', async () => {
        wireEnv({ installed: new Set(['opencode']), listOutput: {} })
        const { attach } = await loadInstaller()

        expect(attach('opencode').ok).toBe(true)
        expect(existsSync(join(tmp, 'home', '.config', 'opencode', 'opencode.json'))).toBe(true)
      })
    })

    it('returns ok:false when the drivable host is not installed', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { attach } = await loadInstaller()

      const result = attach('cc')
      expect(result.ok).toBe(false)
      expect(result.message).toMatch(/not installed/i)
      // It checks which, but must never reach mcp add.
      const addCall = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')
      expect(addCall).toBeUndefined()
    })

    it('surfaces the host CLI stderr when the add command fails', async () => {
      const cliFailure = Object.assign(new Error('Command failed with exit code 1'), {
        status: 1,
        stderr: 'error: an MCP server named "reevesagents" already exists',
      })
      wireEnv({
        installed: new Set(['claude']),
        listOutput: {},
        failAdd: { claude: cliFailure },
      })
      const { attach } = await loadInstaller()

      const result = attach('cc')
      expect(result.ok).toBe(false)
      expect(result.message).toBe('error: an MCP server named "reevesagents" already exists')
      // The bare exit-code message must not leak through.
      expect(result.message).not.toMatch(/exit code/i)
    })

    it('surfaces stderr when it arrives as a Buffer', async () => {
      const cliFailure = Object.assign(new Error('Command failed with exit code 1'), {
        status: 1,
        stderr: Buffer.from('hermes: refused to attach\n'),
      })
      wireEnv({
        installed: new Set(['hermes']),
        listOutput: {},
        failAdd: { hermes: cliFailure },
      })
      const { attach } = await loadInstaller()

      const result = attach('hermes')
      expect(result.ok).toBe(false)
      expect(result.message).toBe('hermes: refused to attach')
    })

    it('throws for an unknown host key', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(() => attach('nope')).toThrow(/Unknown CLI/)
    })

    it('lists the host keys when the CLI is unknown', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(() => attach('nope')).toThrow('Unknown CLI: nope (expected one of grok, cc, codex, kimi, qwen, agy, hermes, gemini, kiro, copilot, opencode)')
    })

    it('attaches, detects status, and detaches gemini, kiro, and copilot with exact CLI arguments', async () => {
      wireEnv({
        installed: new Set(['gemini', 'kiro-cli', 'copilot']),
        listOutput: {
          gemini: '',
          'kiro-cli': 'reevesagents: connected',
          copilot: '',
        },
      })
      const { attach, detach, hostStatus, resolveLaunchCmd } = await loadInstaller()
      const cmd = resolveLaunchCmd()

      const before = hostStatus()
      expect(before.find(h => h.key === 'gemini')).toMatchObject({ installed: true, attached: false, manual: false })
      expect(before.find(h => h.key === 'kiro')).toMatchObject({ installed: true, attached: true, manual: false })
      expect(before.find(h => h.key === 'copilot')).toMatchObject({ installed: true, attached: false, manual: false })

      expect(attach('gemini')).toMatchObject({ key: 'gemini', ok: true, message: 'attached' })
      expect(detach('gemini')).toMatchObject({ key: 'gemini', ok: true, message: 'detached' })
      expect(attach('copilot')).toMatchObject({ key: 'copilot', ok: true, message: 'attached' })
      expect(detach('copilot')).toMatchObject({ key: 'copilot', ok: true, message: 'detached' })
      expect(detach('kiro')).toMatchObject({ key: 'kiro', ok: true, message: 'detached' })
      expect(attach('kiro', true)).toMatchObject({ key: 'kiro', ok: true, message: 'reattached' })

      const callsFor = (bin: string, sub: string) =>
        execFileSync.mock.calls.filter(c => c[0] === bin && c[1]?.[0] === 'mcp' && c[1]?.[1] === sub).map(c => c[1])

      expect(callsFor('gemini', 'add')).toEqual([
        ['mcp', 'add', '--scope', 'user', 'reevesagents', cmd.command, ...cmd.args],
      ])
      expect(callsFor('gemini', 'remove')).toEqual([
        ['mcp', 'remove', '--scope', 'user', 'reevesagents'],
      ])
      expect(callsFor('copilot', 'add')).toEqual([
        ['mcp', 'add', 'reevesagents', '--', cmd.command, ...cmd.args],
      ])
      expect(callsFor('copilot', 'remove')).toEqual([
        ['mcp', 'remove', 'reevesagents'],
      ])
      expect(callsFor('kiro-cli', 'add')).toEqual([
        ['mcp', 'add', '--name', 'reevesagents', '--scope', 'global', '--command', cmd.command, ...cmd.args.flatMap(arg => ['--args', arg])],
      ])
      expect(callsFor('kiro-cli', 'remove')).toEqual([
        ['mcp', 'remove', '--name', 'reevesagents', '--scope', 'global'],
        ['mcp', 'remove', '--name', 'reevesagents', '--scope', 'global'],
      ])
    })

    it('detects gemini as attached from stderr-only mcp list and skips duplicate add', async () => {
      wireEnv({
        installed: new Set(['gemini']),
        listOutput: { gemini: '' },
        listStderr: {
          gemini: 'Configured MCP servers:\n\n✓ reevesagents: node /app/cli.js mcp (stdio) - Connected\n',
        },
      })
      const { attach, detach, hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'gemini')).toMatchObject({
        installed: true,
        attached: true,
        manual: false,
      })
      expect(attach('gemini')).toEqual({
        key: 'gemini',
        label: 'Gemini CLI',
        ok: true,
        message: 'already attached',
      })
      expect(execFileSync.mock.calls.some(c => c[0] === 'gemini' && c[1]?.[1] === 'add')).toBe(false)
      expect(detach('gemini')).toEqual({
        key: 'gemini',
        label: 'Gemini CLI',
        ok: true,
        message: 'detached',
      })
    })

    it('does not treat gemini as attached when mcp list exits non-zero with reevesagents on stderr', async () => {
      wireEnv({
        installed: new Set(['gemini']),
        listOutput: { gemini: '' },
        listStderr: { gemini: 'Error: failed while inspecting reevesagents\n' },
        listStatus: { gemini: 1 },
      })
      const { hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'gemini')).toMatchObject({
        installed: true,
        attached: false,
        manual: false,
      })
    })

    it('accepts a provider alias and reports the canonical key', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: {} })
      const { attach } = await loadInstaller()

      expect(attach('claude-code')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' })
      expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(true)
    })

    it('reports already attached for a repeated single-host attach without adding again', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents: reevesagents mcp - ✓ Connected' },
      })
      const { attach } = await loadInstaller()

      expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'already attached' })
      expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(false)
    })

    it('still adds when only a similarly named server is registered', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents-extras: some other server - ✓ Connected' },
      })
      const { attach } = await loadInstaller()

      expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' })
      expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(true)
    })
  })

  describe('force re-attach', () => {
    it('removes then adds when forced, even if already attached', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: { claude: 'reevesagents: reevesagents mcp' } })
      const { attach } = await loadInstaller()
      expect(attach('cc', true).ok).toBe(true)
      const subs = execFileSync.mock.calls.filter(c => c[0] === 'claude').map(c => c[1]?.[1])
      expect(subs).toContain('remove')
      expect(subs).toContain('add')
      expect(subs.indexOf('remove')).toBeLessThan(subs.indexOf('add'))
    })

    it('attachAll(true) re-attaches an already-attached host instead of skipping', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: { claude: 'reevesagents: reevesagents mcp' } })
      const { attachAll } = await loadInstaller()
      const cc = attachAll(true).find(r => r.key === 'cc')!
      expect(cc.ok).toBe(true)
      expect(cc.message).not.toBe('already attached')
      expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(true)
    })
  })

  describe('tool set', () => {
    const claudeAdd = () => execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')![1] as string[]
    const opencodeCommand = () => JSON.parse(
      readFileSync(join(process.env.REEVES_HOME!, '.config', 'opencode', 'opencode.json'), 'utf-8'),
    ).mcp.reevesagents.command as string[]

    it('registers the plain mcp command by default and for full', async () => {
      wireEnv({ installed: new Set(['claude', 'opencode']), listOutput: {} })
      const { attach } = await loadInstaller()
      for (const tools of [undefined, 'full'] as const) {
        execFileSync.mockClear()
        attach('cc', false, tools)
        attach('opencode', false, tools)
        expect(claudeAdd().at(-1)).toBe('mcp')
        expect(opencodeCommand().at(-1)).toBe('mcp')
      }
    })

    it('registers mcp --tools core on command-based and file-based hosts', async () => {
      wireEnv({ installed: new Set(['claude', 'opencode']), listOutput: {} })
      // Start without an entry an earlier test left, or attachAll skips the host.
      rmSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true, force: true })
      const { attachAll } = await loadInstaller()
      attachAll(false, 'core')
      expect(claudeAdd().slice(-3)).toEqual(['mcp', '--tools', 'core'])
      expect(opencodeCommand().slice(-3)).toEqual(['mcp', '--tools', 'core'])
    })

    it('replaces an existing registration with the new set when forced', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: { claude: 'reevesagents: reevesagents mcp' } })
      const { attachAll } = await loadInstaller()
      attachAll(true, 'core')
      const subs = execFileSync.mock.calls.filter(c => c[0] === 'claude').map(c => c[1]?.[1])
      expect(subs.indexOf('remove')).toBeLessThan(subs.indexOf('add'))
      expect(claudeAdd().slice(-3)).toEqual(['mcp', '--tools', 'core'])
    })
  })

  describe('resolveLaunchCmd', () => {
    it('resolves an absolute node + entry when the entry is a js file', async () => {
      const { resolveLaunchCmd } = await loadInstaller()
      const dir = mkdtempSync(join(tmpdir(), 'reeves-launch-'))
      const js = join(dir, 'cli.js')
      writeFileSync(js, '// entry')
      try {
        const cmd = resolveLaunchCmd(js)
        expect(cmd.command).toBe(process.execPath)
        expect(cmd.args).toEqual([realpathSync(js), 'mcp'])
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })

    it('falls back to the absolute bin on PATH when the entry is not a js file', async () => {
      wireEnv({ installed: new Set(['reevesagents']), listOutput: {} })
      const { resolveLaunchCmd } = await loadInstaller()
      const cmd = resolveLaunchCmd('/no/such/reeves-entry')
      expect(cmd).toEqual({ command: '/usr/bin/reevesagents', args: ['mcp'] })
    })

    it('falls back to the bare name when nothing resolves', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { resolveLaunchCmd } = await loadInstaller()
      const cmd = resolveLaunchCmd('/no/such/reeves-entry')
      expect(cmd).toEqual({ command: 'reevesagents', args: ['mcp'] })
    })
  })

  describe('attachAll', () => {
    it('attaches every installed drivable host, including file-based opencode', async () => {
      // claude + qwen (CLI-based) and opencode (file-based) installed;
      // codex/kimi/hermes not installed.
      wireEnv({
        installed: new Set(['claude', 'qwen', 'opencode']),
        listOutput: {},
      })
      const { attachAll } = await loadInstaller()

      const results = attachAll()
      const keys = results.map(r => r.key).sort()
      expect(keys).toEqual(['cc', 'opencode', 'qwen'])
      expect(results.every(r => r.ok)).toBe(true)

      // No add was issued for an uninstalled host.
      const codexAdd = execFileSync.mock.calls.find(c => c[0] === 'codex' && c[1]?.[1] === 'add')
      expect(codexAdd).toBeUndefined()
    })

    it('rewrites a disabled opencode entry instead of skipping it as already attached', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const dir = join(process.env.REEVES_HOME!, '.config', 'opencode')
      mkdirSync(dir, { recursive: true })
      const cfgPath = join(dir, 'opencode.json')
      writeFileSync(cfgPath, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['reevesagents', 'mcp'], enabled: false } },
      }), 'utf-8')
      const { attachAll } = await loadInstaller()

      const result = attachAll().find(r => r.key === 'opencode')!
      expect(result.message).toBe('attached')
      expect(JSON.parse(readFileSync(cfgPath, 'utf-8')).mcp.reevesagents.enabled).toBe(true)
    })

    it('returns an empty list when no drivable host is installed', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { attachAll } = await loadInstaller()

      expect(attachAll()).toEqual([])
    })

    it('skips an already-attached host and reports it as success without re-adding', async () => {
      // claude is already attached (its mcp list shows reevesagents); qwen is not.
      // attach-all must not re-issue add for claude (which the real CLI would
      // reject as "already exists") yet still count it as ok.
      wireEnv({
        installed: new Set(['claude', 'qwen']),
        listOutput: { claude: 'reevesagents: reevesagents mcp - ✓ Connected' },
      })
      const { attachAll } = await loadInstaller()

      const results = attachAll()
      expect(results.every(r => r.ok)).toBe(true)
      const cc = results.find(r => r.key === 'cc')!
      expect(cc.message).toBe('already attached')

      // No add was issued for the already-attached host.
      const claudeAdd = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')
      expect(claudeAdd).toBeUndefined()
      // The not-yet-attached host was still attached.
      const qwenAdd = execFileSync.mock.calls.find(c => c[0] === 'qwen' && c[1]?.[1] === 'add')
      expect(qwenAdd).toBeDefined()
    })
  })

  describe('detach', () => {
    it('builds the mcp remove argv and returns ok:true for a drivable installed host', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: {} })
      const { detach } = await loadInstaller()

      const result = detach('cc')
      expect(result).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'detached' })
      const removeCall = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'remove')!
      expect(removeCall[1]).toEqual(['mcp', 'remove', 'reevesagents'])
    })

    it('accepts a provider alias', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: {} })
      const { detach } = await loadInstaller()

      expect(detach('claude')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'detached' })
      expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'remove')).toBe(true)
    })

    it('detaches opencode by editing its config file (no CLI remove call)', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {} })
      const { detach } = await loadInstaller()

      const result = detach('opencode')
      expect(result.ok).toBe(true)
      expect(execFileSync).not.toHaveBeenCalledWith('opencode', expect.arrayContaining(['mcp', 'remove']), expect.anything())
    })
  })

  describe('kimi code host', () => {
    const kimiHome = () => join(process.env.REEVES_HOME!, '.kimi-code')
    // REEVES_HOME is shared across the suite, so reset the kimi-code home per test
    // to keep plugin/mcp.json state from leaking between these cases.
    beforeEach(() => rmSync(kimiHome(), { recursive: true, force: true }))
    const writePlugin = (enabled: boolean) => {
      mkdirSync(join(kimiHome(), 'plugins'), { recursive: true })
      writeFileSync(join(kimiHome(), 'plugins', 'installed.json'), JSON.stringify({ plugins: [{ id: 'reevesagents', enabled }] }))
    }

    it('reports kimi attached via its plugin (not "detached") and never probes kimi mcp list', async () => {
      writePlugin(true)
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: true })
      const { hostStatus } = await loadInstaller()

      const kimi = hostStatus().find(h => h.key === 'kimi')!
      expect(kimi.installed).toBe(true)
      expect(kimi.attached).toBe(true)
      expect(execFileSync).not.toHaveBeenCalledWith('kimi', ['mcp', 'list'], expect.anything())
    })

    it('attaches kimi code by writing ~/.kimi-code/mcp.json (no CLI add)', async () => {
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: true })
      const { attach } = await loadInstaller()

      expect(attach('kimi').ok).toBe(true)
      const cfg = JSON.parse(readFileSync(join(kimiHome(), 'mcp.json'), 'utf-8'))
      expect(cfg.mcpServers.reevesagents.args.at(-1)).toBe('mcp')
      expect(execFileSync).not.toHaveBeenCalledWith('kimi', expect.arrayContaining(['mcp', 'add']), expect.anything())
    })

    it('does not duplicate reevesagents in mcp.json when the plugin already provides it', async () => {
      writePlugin(true)
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: true })
      const { attach } = await loadInstaller()

      expect(attach('kimi').ok).toBe(true)
      expect(existsSync(join(kimiHome(), 'mcp.json'))).toBe(false)
    })

    it('detaches kimi code by removing only its mcp.json entry', async () => {
      mkdirSync(kimiHome(), { recursive: true })
      writeFileSync(join(kimiHome(), 'mcp.json'), JSON.stringify({ mcpServers: { other: { command: 'x' }, reevesagents: { command: 'n', args: ['mcp'] } } }))
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: true })
      const { detach, hostStatus } = await loadInstaller()

      expect(detach('kimi').ok).toBe(true)
      const cfg = JSON.parse(readFileSync(join(kimiHome(), 'mcp.json'), 'utf-8'))
      expect(cfg.mcpServers.reevesagents).toBeUndefined()
      expect(cfg.mcpServers.other).toBeTruthy()
      expect(hostStatus().find(h => h.key === 'kimi')!.attached).toBe(false)
      expect(execFileSync).not.toHaveBeenCalledWith('kimi', expect.arrayContaining(['mcp', 'remove']), expect.anything())
    })

    it('leaves an mcp.json it cannot parse untouched and says so', async () => {
      const path = join(kimiHome(), 'mcp.json')
      const broken = '{ "mcpServers": { "github": { "command": "gh-mcp", "env": { "TOKEN": "s3cret" }, } } }\n'
      mkdirSync(kimiHome(), { recursive: true })
      writeFileSync(path, broken)
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: true })
      const { attach, detach, hostStatus } = await loadInstaller()

      expect(attach('kimi')).toMatchObject({ ok: false, message: `could not edit config (add it manually): ${path} is not valid JSON` })
      expect(detach('kimi')).toMatchObject({ ok: false, message: `${path} is not valid JSON` })
      expect(hostStatus().find(h => h.key === 'kimi')!.attached).toBe(false)
      expect(readFileSync(path, 'utf-8')).toBe(broken)
    })

    it('still uses the legacy CLI path for the legacy Kimi CLI', async () => {
      wireEnv({ installed: new Set(['kimi']), listOutput: {}, kimiCode: false })
      const { attach } = await loadInstaller()

      expect(attach('kimi').ok).toBe(true)
      expect(execFileSync).toHaveBeenCalledWith('kimi', expect.arrayContaining(['mcp', 'add']), expect.anything())
    })
  })

  describe('opencode CLI commands', () => {
    const dir = () => join(process.env.REEVES_HOME!, '.config', 'opencode')
    // Real OpenCode 1.19.2 help, printed on stderr with an empty stdout. It has
    // non-interactive `mcp add` (with `--` for local commands) and `mcp list`, but
    // no `--global` flag on `mcp add` and no `mcp remove` command.
    const OPENCODE_119_HELP = {
      'opencode mcp --help': 'opencode mcp\n\nManage MCP servers\n\nCommands:\n  opencode mcp list     list configured MCP servers\n  opencode mcp add      add an MCP server\n  opencode mcp auth     authenticate with an OAuth-enabled MCP server\n  opencode mcp logout   remove OAuth credentials for an MCP server\n  opencode mcp debug    debug OAuth connections\n\nFlags:\n  --help, -h  show help information\n',
      'opencode mcp add --help': 'opencode mcp add\n\nAdd an MCP server\n\nUsage: opencode mcp add [name] [options]\n\nPositionals:\n  name  name of the MCP server\n\nFlags:\n  --url string         URL for a remote MCP server\n  --header key=value   HTTP header for a remote server, as name=value\n  --env key=value      environment variable for a local server, as name=value\n  --                   arguments for the local command\n  --help, -h           show help information\n',
    }
    // A build that also lists `--global` on `mcp add` and exposes `mcp remove`.
    const GLOBAL_REMOVE_HELP = {
      'opencode mcp --help': `${OPENCODE_119_HELP['opencode mcp --help']}  opencode mcp remove   remove an MCP server\n`,
      'opencode mcp add --help': `${OPENCODE_119_HELP['opencode mcp add --help']}  --global             write to the global config instead of the project config\n`,
    }
    // Older OpenCode has an interactive `mcp add` with no non-interactive flags.
    const OLD_HELP = {
      'opencode mcp --help': OPENCODE_119_HELP['opencode mcp --help'],
      'opencode mcp add --help': 'opencode mcp add\n\nAdd an MCP server interactively\n\nFlags:\n  --help, -h  show help information\n',
    }
    const addMutations = () => execFileSync.mock.calls.filter(c => c[0] === 'opencode' && c[1]?.[1] === 'add')
    const removeMutations = () => execFileSync.mock.calls.filter(c => c[0] === 'opencode' && c[1]?.[1] === 'remove')

    beforeEach(() => rmSync(dir(), { recursive: true, force: true }))

    it('attaches OpenCode 1.19.2 with the absolute launcher and no --global flag', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach } = await loadInstaller()

      expect(attach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'attached' })
      const argv = addMutations()[0]![1]
      expect(argv.slice(0, 4)).toEqual(['mcp', 'add', 'reevesagents', '--'])
      expect(argv).not.toContain('--global')
      expect(argv[4]).toBe(process.execPath)
      expect(argv.at(-1)).toBe('mcp')
      // CLI-managed path: no config file is created.
      expect(existsSync(join(dir(), 'opencode.json'))).toBe(false)
    })

    it('passes --global only when the help lists it', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: GLOBAL_REMOVE_HELP })
      const { attach } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      const argv = addMutations()[0]![1]
      expect(argv.slice(0, 5)).toEqual(['mcp', 'add', 'reevesagents', '--global', '--'])
      expect(argv[5]).toBe(process.execPath)
    })

    it('preserves the selected core tool set on the CLI-managed path', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach } = await loadInstaller()

      expect(attach('opencode', false, 'core').ok).toBe(true)
      expect(addMutations()[0]![1].slice(-3)).toEqual(['mcp', '--tools', 'core'])
    })

    it('lists and removes through OpenCode mcp commands when the version exposes them', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      writeFileSync(path, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['node', 'entry.js', 'mcp'] } },
      }), 'utf-8')
      wireEnv({
        installed: new Set(['opencode']),
        listOutput: { opencode: 'reevesagents  connected' },
        helpOutput: GLOBAL_REMOVE_HELP,
      })
      const { detach, hostStatus } = await loadInstaller()

      const status = hostStatus().find(h => h.key === 'opencode')!
      expect(status).toMatchObject({ installed: true, attached: true, manual: false })
      // Status comes from the readable config, not `opencode mcp list`.
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode' && c[1]?.[1] === 'list')).toBe(false)

      expect(detach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'detached' })
      expect(removeMutations()[0]![1]).toEqual(['mcp', 'remove', 'reevesagents', '--global'])
    })

    it('leaves a JSONC config with comments byte-for-byte unchanged on the 1.19.2 CLI-managed path', async () => {
      const path = join(dir(), 'opencode.jsonc')
      mkdirSync(dir(), { recursive: true })
      const jsonc = '{\n  // keep this comment\n  "mcp": { "servers": { "other": { "type": "local", "command": ["x"] } } },\n}\n'
      writeFileSync(path, jsonc)
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach, detach } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      expect(readFileSync(path, 'utf-8')).toBe(jsonc)
      // 1.19.2 has no `mcp remove`, so detach falls back to the config and refuses
      // to rewrite JSONC comments.
      expect(detach('opencode').ok).toBe(false)
      expect(readFileSync(path, 'utf-8')).toBe(jsonc)
    })

    it('falls back to editing the config on older OpenCode without non-interactive commands', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OLD_HELP })
      const { attach, detach, hostStatus } = await loadInstaller()

      expect(attach('opencode')).toMatchObject({ ok: true })
      const cfg = JSON.parse(readFileSync(join(dir(), 'opencode.json'), 'utf-8'))
      expect(cfg.mcp.reevesagents.command.at(-1)).toBe('mcp')
      expect(addMutations()).toEqual([])
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)

      expect(detach('opencode').ok).toBe(true)
      expect(JSON.parse(readFileSync(join(dir(), 'opencode.json'), 'utf-8')).mcp.reevesagents).toBeUndefined()
      expect(removeMutations()).toEqual([])
    })

    it('never rewrites a JSONC config on the older-version fallback', async () => {
      const path = join(dir(), 'opencode.jsonc')
      mkdirSync(dir(), { recursive: true })
      const jsonc = '{\n  // comment\n  "mcp": {}\n}\n'
      writeFileSync(path, jsonc)
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OLD_HELP })
      const { attach, hostStatus } = await loadInstaller()

      const result = attach('opencode')
      expect(result.ok).toBe(false)
      expect(result.message).toContain('is not valid JSON')
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(false)
      expect(readFileSync(path, 'utf-8')).toBe(jsonc)
    })

    it('leaves an unsupported config shape untouched on the fallback path', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      const unsupported = JSON.stringify({ mcp: [] }, null, 2)
      writeFileSync(path, unsupported, 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OLD_HELP })
      const { attach } = await loadInstaller()

      const result = attach('opencode')
      expect(result.ok).toBe(false)
      expect(result.message).toContain('unsupported OpenCode config shape')
      expect(readFileSync(path, 'utf-8')).toBe(unsupported)
    })

    it('edits the v2 mcp.servers shape on the fallback path without touching other servers', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      writeFileSync(path, JSON.stringify({ mcp: { servers: { other: { type: 'local', command: ['x'] } } } }), 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OLD_HELP })
      const { attach, detach, hostStatus } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      let cfg = JSON.parse(readFileSync(path, 'utf-8'))
      expect(cfg.mcp.servers.reevesagents.type).toBe('local')
      expect(cfg.mcp.servers.other).toBeTruthy()
      expect(cfg.mcp.reevesagents).toBeUndefined()
      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)

      expect(detach('opencode').ok).toBe(true)
      cfg = JSON.parse(readFileSync(path, 'utf-8'))
      expect(cfg.mcp.servers.reevesagents).toBeUndefined()
      expect(cfg.mcp.servers.other).toBeTruthy()
    })

    it('detaches a current OpenCode without mcp remove by editing a strict config only when safe', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      writeFileSync(path, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['node', 'entry.js', 'mcp'], enabled: true } },
      }), 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach, detach } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      expect(detach('opencode').ok).toBe(true)
      expect(JSON.parse(readFileSync(path, 'utf-8')).mcp.reevesagents).toBeUndefined()
      expect(removeMutations()).toEqual([])
    })

    it('refuses to rewrite a JSONC config when detaching without mcp remove', async () => {
      const path = join(dir(), 'opencode.jsonc')
      mkdirSync(dir(), { recursive: true })
      const jsonc = '{\n  // keep this comment\n  "mcp": { "reevesagents": { "type": "local", "command": ["x", "mcp"] } },\n}\n'
      writeFileSync(path, jsonc)
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { detach } = await loadInstaller()

      const result = detach('opencode')
      expect(result.ok).toBe(false)
      expect(result.message).toContain('is not valid JSON')
      expect(result.message).toContain(path)
      expect(result.message).toContain('by hand')
      expect(readFileSync(path, 'utf-8')).toBe(jsonc)
    })

    it('treats a switched-off entry as not attached and turns it back on without mcp add', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      writeFileSync(path, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['node', 'entry.js', 'mcp'], enabled: false } },
      }), 'utf-8')
      // `mcp list` still names a switched-off server; the config check wins.
      wireEnv({ installed: new Set(['opencode']), listOutput: { opencode: 'reevesagents  disabled' }, helpOutput: OPENCODE_119_HELP })
      const { attach, hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(false)
      expect(attach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'attached' })
      expect(JSON.parse(readFileSync(path, 'utf-8')).mcp.reevesagents.enabled).toBe(true)
      expect(addMutations()).toEqual([])
    })

    it('reads a readable config before asking OpenCode, and probes help once per operation', async () => {
      const path = join(dir(), 'opencode.json')
      mkdirSync(dir(), { recursive: true })
      writeFileSync(path, JSON.stringify({
        mcp: { reevesagents: { type: 'local', command: ['node', 'entry.js', 'mcp'] } },
      }), 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: { opencode: 'reevesagents  connected' }, helpOutput: OPENCODE_119_HELP })
      const { attach, hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
      // A readable config settles the status without starting OpenCode at all.
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode')).toBe(false)
      expect(spawnSync.mock.calls.some(c => c[0] === 'opencode')).toBe(false)
      expect(attach('opencode').message).toBe('already attached')
      // The readable config answers both calls; OpenCode is only asked for its help once.
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode' && c[1]?.[1] === 'list')).toBe(false)
      expect(spawnSync.mock.calls.filter(c => c[0] === 'opencode')).toHaveLength(2)
    })

    it('asks OpenCode for status only when the config has comments', async () => {
      mkdirSync(dir(), { recursive: true })
      writeFileSync(join(dir(), 'opencode.jsonc'), '{\n  // keep\n  "mcp": {}\n}\n', 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: { opencode: 'reevesagents  connected' }, helpOutput: OPENCODE_119_HELP })
      const { hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode' && c[1]?.[1] === 'list')).toBe(true)
    })
  })
})
