import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Drive the installer without touching a real CLI: every execFileSync call (which /
// mcp list / mcp add / mcp remove) is routed through this single mock. This exercises
// the non-Windows branch (execFileSync direct), so it runs on Linux CI; the cmd.exe
// wrapping is Windows-only and validated on a real Windows runner.
const execFileSync = vi.hoisted(() => vi.fn())
// OpenCode prints its `--help` output on stderr, so capability probes use spawnSync.
const spawnSync = vi.hoisted(() => vi.fn())

vi.mock('node:child_process', () => ({ execFileSync, spawnSync }))

async function loadInstaller() {
  return import('../src/mcp/installer.js')
}

interface FakeEnv {
  installed: Set<string>
  listOutput: Record<string, string>
  // Help text keyed by "<bin> <args joined by space>", for capability probes.
  helpOutput?: Record<string, string>
}

function wireEnv(env: FakeEnv): void {
  execFileSync.mockImplementation((file: string, args: string[]) => {
    if (file === 'which') {
      const bin = args[0]!
      if (env.installed.has(bin)) return `/usr/bin/${bin}\n`
      throw new Error(`which: ${bin} not found`)
    }
    const sub = args[1]
    if (sub === 'list') return env.listOutput[file] ?? ''
    return ''
  })
  // Capability probes ask a host's help; OpenCode writes it to stderr with an
  // empty stdout, so the fake answers on stderr the same way.
  spawnSync.mockImplementation((file: string, args: string[]) => ({
    stdout: '',
    stderr: env.helpOutput?.[`${file} ${args.join(' ')}`] ?? '',
    status: 0,
  }))
}

// Give each test a fresh home so OpenCode's config checks never read the real
// ~/.config/opencode.
const homeRoot = mkdtempSync(join(tmpdir(), 'reeves-win-installer-'))
let homeCounter = 0
beforeEach(() => {
  execFileSync.mockReset()
  spawnSync.mockReset()
  process.env.REEVES_HOME = join(homeRoot, `home-${homeCounter++}`)
})
afterAll(() => {
  delete process.env.REEVES_HOME
  rmSync(homeRoot, { recursive: true, force: true })
})

const opencodeConfigPath = () => join(process.env.REEVES_HOME!, '.config', 'opencode', 'opencode.json')

describe.skipIf(process.platform === 'win32')('win installer', () => {
  it('registers the server as reevesagents-win with the node.exe launcher for Claude Code', async () => {
    wireEnv({ installed: new Set(['claude']), listOutput: {} })
    const { attach } = await loadInstaller()

    expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' })
    const argv = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'add')![1]
    expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents-win'])
    expect(argv[argv.indexOf('-s') + 1]).toBe('user')
    expect(argv).toContain('--')
    // Launcher is node.exe + entry + 'mcp' (resolveLaunchCmd on the running .js).
    expect(argv[argv.length - 1]).toBe('mcp')
  })

  it('reports already attached for a repeated single-host attach without adding again', async () => {
    wireEnv({
      installed: new Set(['claude']),
      listOutput: { claude: 'reevesagents-win: reevesagents-win mcp - Connected' },
    })
    const { attach } = await loadInstaller()

    expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'already attached' })
    expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(false)
  })

  it('still adds when only the unix reevesagents server is registered', async () => {
    wireEnv({
      installed: new Set(['claude']),
      listOutput: { claude: 'reevesagents: reevesagents mcp - Connected' },
    })
    const { attach } = await loadInstaller()

    expect(attach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'attached' })
    expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(true)
  })

  it('still runs add for a forced single-host attach when already attached', async () => {
    wireEnv({
      installed: new Set(['claude']),
      listOutput: { claude: 'reevesagents-win: reevesagents-win mcp - Connected' },
    })
    const { attach } = await loadInstaller()

    expect(attach('cc', true).ok).toBe(true)
    expect(execFileSync.mock.calls.some(c => c[0] === 'claude' && c[1]?.[1] === 'add')).toBe(true)
  })

  it('uses the -- separator and no scope for codex and kimi', async () => {
    const { attach } = await loadInstaller()
    for (const bin of ['codex', 'kimi'] as const) {
      execFileSync.mockReset()
      wireEnv({ installed: new Set([bin]), listOutput: {} })
      expect(attach(bin).ok).toBe(true)
      const argv = execFileSync.mock.calls.find(c => c[0] === bin && c[1]?.[1] === 'add')![1]
      expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents-win'])
      expect(argv).toContain('--')
      expect(argv).not.toContain('-s')
    }
  })

  it('uses a positional command with no -- for qwen', async () => {
    wireEnv({ installed: new Set(['qwen']), listOutput: {} })
    const { attach } = await loadInstaller()
    expect(attach('qwen').ok).toBe(true)
    const argv = execFileSync.mock.calls.find(c => c[0] === 'qwen' && c[1]?.[1] === 'add')![1]
    expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents-win'])
    expect(argv).not.toContain('--')
  })

  it('uses the -- separator and no scope for agy (Antigravity CLI)', async () => {
    wireEnv({ installed: new Set(['agy']), listOutput: {} })
    const { attach } = await loadInstaller()
    expect(attach('agy').ok).toBe(true)
    const argv = execFileSync.mock.calls.find(c => c[0] === 'agy' && c[1]?.[1] === 'add')![1]
    expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents-win'])
    expect(argv).toContain('--')
    expect(argv).not.toContain('-s')
    expect(argv[argv.length - 1]).toBe('mcp')
  })

  it('uses --command / --args for hermes', async () => {
    wireEnv({ installed: new Set(['hermes']), listOutput: {} })
    const { attach } = await loadInstaller()
    expect(attach('hermes').ok).toBe(true)
    const argv = execFileSync.mock.calls.find(c => c[0] === 'hermes' && c[1]?.[1] === 'add')![1]
    expect(argv.slice(0, 3)).toEqual(['mcp', 'add', 'reevesagents-win'])
    expect(argv).toContain('--command')
    expect(argv).toContain('--args')
  })

  it('uses user scope on add and remove for gemini', async () => {
    wireEnv({ installed: new Set(['gemini']), listOutput: {} })
    const { attach, detach, hostStatus } = await loadInstaller()
    expect(hostStatus().find(h => h.key === 'gemini')).toMatchObject({
      key: 'gemini',
      bin: 'gemini',
      label: 'Gemini CLI',
      installed: true,
      attached: false,
      manual: false,
    })
    expect(attach('gemini')).toEqual({ key: 'gemini', label: 'Gemini CLI', ok: true, message: 'attached' })
    const addArgv = execFileSync.mock.calls.find(c => c[0] === 'gemini' && c[1]?.[1] === 'add')![1]
    expect(addArgv.slice(0, 5)).toEqual(['mcp', 'add', '--scope', 'user', 'reevesagents-win'])
    expect(addArgv).not.toContain('--')
    expect(addArgv.at(-1)).toBe('mcp')

    expect(detach('gemini')).toEqual({ key: 'gemini', label: 'Gemini CLI', ok: true, message: 'detached' })
    const removeArgv = execFileSync.mock.calls.find(c => c[0] === 'gemini' && c[1]?.[1] === 'remove')![1]
    expect(removeArgv).toEqual(['mcp', 'remove', '--scope', 'user', 'reevesagents-win'])
  })

  it('uses flag-only global scope with repeated --args for kiro', async () => {
    wireEnv({ installed: new Set(['kiro-cli']), listOutput: {} })
    const { attach, detach, hostStatus } = await loadInstaller()
    expect(hostStatus().find(h => h.key === 'kiro')).toMatchObject({
      key: 'kiro',
      bin: 'kiro-cli',
      label: 'Kiro CLI',
      installed: true,
      attached: false,
      manual: false,
    })
    expect(attach('kiro')).toEqual({ key: 'kiro', label: 'Kiro CLI', ok: true, message: 'attached' })
    const addArgv = execFileSync.mock.calls.find(c => c[0] === 'kiro-cli' && c[1]?.[1] === 'add')![1]
    expect(addArgv.slice(0, 7)).toEqual(['mcp', 'add', '--name', 'reevesagents-win', '--scope', 'global', '--command'])
    expect(addArgv.filter((arg: string) => arg === '--args').length).toBeGreaterThanOrEqual(1)
    expect(addArgv.at(-1)).toBe('mcp')

    expect(detach('kiro')).toEqual({ key: 'kiro', label: 'Kiro CLI', ok: true, message: 'detached' })
    const removeArgv = execFileSync.mock.calls.find(c => c[0] === 'kiro-cli' && c[1]?.[1] === 'remove')![1]
    expect(removeArgv).toEqual(['mcp', 'remove', '--name', 'reevesagents-win', '--scope', 'global'])
  })

  it('uses the -- separator and no scope for copilot', async () => {
    wireEnv({ installed: new Set(['copilot']), listOutput: {} })
    const { attach, detach, hostStatus } = await loadInstaller()
    expect(hostStatus().find(h => h.key === 'copilot')).toMatchObject({
      key: 'copilot',
      bin: 'copilot',
      label: 'GitHub Copilot CLI',
      installed: true,
      attached: false,
      manual: false,
    })
    expect(attach('copilot')).toEqual({ key: 'copilot', label: 'GitHub Copilot CLI', ok: true, message: 'attached' })
    const addArgv = execFileSync.mock.calls.find(c => c[0] === 'copilot' && c[1]?.[1] === 'add')![1]
    expect(addArgv.slice(0, 4)).toEqual(['mcp', 'add', 'reevesagents-win', '--'])
    expect(addArgv).not.toContain('--scope')
    expect(addArgv.at(-1)).toBe('mcp')

    expect(detach('copilot')).toEqual({ key: 'copilot', label: 'GitHub Copilot CLI', ok: true, message: 'detached' })
    const removeArgv = execFileSync.mock.calls.find(c => c[0] === 'copilot' && c[1]?.[1] === 'remove')![1]
    expect(removeArgv).toEqual(['mcp', 'remove', 'reevesagents-win'])
  })

  it('reports older opencode as manual and runs no add/remove command', async () => {
    mkdirSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true })
    writeFileSync(opencodeConfigPath(), '{\n  // keep\n  "mcp": {}\n}\n', 'utf-8')
    wireEnv({ installed: new Set(['opencode']), listOutput: {} })
    const { attach, hostStatus } = await loadInstaller()
    const result = attach('opencode')
    expect(result.ok).toBe(false)
    expect(result.message).toMatch(/manual/i)
    expect(hostStatus().find(h => h.key === 'opencode')!.manual).toBe(true)
    const mutations = execFileSync.mock.calls.filter(c => c[0] === 'opencode' && ['add', 'remove'].includes(c[1]?.[1]) && !c[1].includes('--help'))
    expect(mutations).toEqual([])
  })

  describe('opencode MCP commands', () => {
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
    const OLD_HELP = {
      'opencode mcp --help': OPENCODE_119_HELP['opencode mcp --help'],
      'opencode mcp add --help': 'opencode mcp add\n\nAdd an MCP server interactively\n\nFlags:\n  --help, -h  show help information\n',
    }
    const addMutations = () => execFileSync.mock.calls.filter(c => c[0] === 'opencode' && c[1]?.[1] === 'add')
    const removeMutations = () => execFileSync.mock.calls.filter(c => c[0] === 'opencode' && c[1]?.[1] === 'remove')

    it('attaches OpenCode 1.19.2 with the absolute launcher and no --global flag', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach } = await loadInstaller()

      expect(attach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'attached' })
      const argv = addMutations()[0]![1]
      expect(argv.slice(0, 4)).toEqual(['mcp', 'add', 'reevesagents-win', '--'])
      expect(argv).not.toContain('--global')
      expect(argv[4]).toBe(process.execPath)
      expect(argv.at(-1)).toBe('mcp')
    })

    it('passes --global only when the help lists it', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: GLOBAL_REMOVE_HELP })
      const { attach } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      const argv = addMutations()[0]![1]
      expect(argv.slice(0, 5)).toEqual(['mcp', 'add', 'reevesagents-win', '--global', '--'])
      expect(argv[5]).toBe(process.execPath)
    })

    it('lists attached state and removes a current OpenCode through its mcp commands', async () => {
      mkdirSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true })
      writeFileSync(opencodeConfigPath(), JSON.stringify({
        mcp: { 'reevesagents-win': { type: 'local', command: ['node', 'entry.js', 'mcp'] } },
      }), 'utf-8')
      wireEnv({
        installed: new Set(['opencode']),
        listOutput: { opencode: 'reevesagents-win  connected' },
        helpOutput: GLOBAL_REMOVE_HELP,
      })
      const { hostStatus, detach } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')).toMatchObject({
        installed: true,
        attached: true,
        manual: false,
      })
      // The readable config answers the status check without starting OpenCode.
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode')).toBe(false)
      expect(spawnSync.mock.calls.some(c => c[0] === 'opencode')).toBe(false)
      expect(detach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'detached' })
      expect(removeMutations()[0]![1]).toEqual(['mcp', 'remove', 'reevesagents-win', '--global'])
    })

    it('treats a switched-off entry as not attached and turns it back on without mcp add', async () => {
      mkdirSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true })
      writeFileSync(opencodeConfigPath(), JSON.stringify({
        mcp: { 'reevesagents-win': { type: 'local', command: ['node', 'entry.js', 'mcp'], enabled: false } },
      }), 'utf-8')
      // `mcp list` still names a switched-off server; the config check wins.
      wireEnv({ installed: new Set(['opencode']), listOutput: { opencode: 'reevesagents-win  disabled' }, helpOutput: OPENCODE_119_HELP })
      const { attach, hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(false)
      expect(attach('opencode')).toEqual({ key: 'opencode', label: 'OpenCode CLI', ok: true, message: 'attached' })
      expect(JSON.parse(readFileSync(opencodeConfigPath(), 'utf-8')).mcp['reevesagents-win'].enabled).toBe(true)
      expect(addMutations()).toEqual([])
    })

    it('asks OpenCode for status only when the config has comments', async () => {
      mkdirSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true })
      writeFileSync(join(process.env.REEVES_HOME!, '.config', 'opencode', 'opencode.jsonc'), '{\n  // keep\n  "mcp": {}\n}\n', 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: { opencode: 'reevesagents-win  connected' }, helpOutput: OPENCODE_119_HELP })
      const { hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.attached).toBe(true)
      expect(execFileSync.mock.calls.some(c => c[0] === 'opencode' && c[1]?.[1] === 'list')).toBe(true)
    })

    it('keeps older OpenCode on the manual fallback without rewriting any config', async () => {
      mkdirSync(join(process.env.REEVES_HOME!, '.config', 'opencode'), { recursive: true })
      writeFileSync(opencodeConfigPath(), '{\n  // keep\n  "mcp": {}\n}\n', 'utf-8')
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OLD_HELP })
      const { attach, hostStatus } = await loadInstaller()

      expect(hostStatus().find(h => h.key === 'opencode')!.manual).toBe(true)
      expect(attach('opencode').ok).toBe(false)
      expect(addMutations()).toEqual([])
      expect(removeMutations()).toEqual([])
    })

    it('reports OpenCode 1.19.2 (no mcp remove) as manually removable', async () => {
      wireEnv({ installed: new Set(['opencode']), listOutput: {}, helpOutput: OPENCODE_119_HELP })
      const { attach, detach } = await loadInstaller()

      expect(attach('opencode').ok).toBe(true)
      const result = detach('opencode')
      expect(result.ok).toBe(false)
      expect(result.message).toMatch(/manually/i)
      expect(removeMutations()).toEqual([])
    })
  })

  describe('attach-detection is mutually exclusive with the unix package', () => {
    it('does NOT count the unix reevesagents server as attached', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents: reevesagents mcp - Connected' },
      })
      const { hostStatus } = await loadInstaller()
      expect(hostStatus().find(h => h.key === 'cc')!.attached).toBe(false)
    })

    it('counts a reevesagents-win entry as attached', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: { claude: 'reevesagents-win: reevesagents-win mcp - Connected' },
      })
      const { hostStatus } = await loadInstaller()
      expect(hostStatus().find(h => h.key === 'cc')!.attached).toBe(true)
    })

    it('counts reevesagents-win even when the unix sibling is also listed', async () => {
      wireEnv({
        installed: new Set(['claude']),
        listOutput: {
          claude: [
            'reevesagents: reevesagents mcp - Connected',
            'reevesagents-win: reevesagents-win mcp - Connected',
          ].join('\n'),
        },
      })
      const { hostStatus } = await loadInstaller()
      expect(hostStatus().find(h => h.key === 'cc')!.attached).toBe(true)
    })
  })

  describe('resolveLaunchCmd', () => {
    it('resolves node.exe + entry + mcp for a js entry', async () => {
      const { resolveLaunchCmd } = await loadInstaller()
      const dir = mkdtempSync(join(tmpdir(), 'reeves-win-launch-'))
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

    it('falls back to the absolute bin on PATH when the entry is not js', async () => {
      wireEnv({ installed: new Set(['reevesagents-win']), listOutput: {} })
      const { resolveLaunchCmd } = await loadInstaller()
      expect(resolveLaunchCmd('/no/such/entry')).toEqual({ command: '/usr/bin/reevesagents-win', args: ['mcp'] })
    })

    it('falls back to the bare name when nothing resolves', async () => {
      wireEnv({ installed: new Set(), listOutput: {} })
      const { resolveLaunchCmd } = await loadInstaller()
      expect(resolveLaunchCmd('/no/such/entry')).toEqual({ command: 'reevesagents-win', args: ['mcp'] })
    })
  })

  describe('detach', () => {
    it('builds the mcp remove argv for a drivable host', async () => {
      wireEnv({ installed: new Set(['claude']), listOutput: {} })
      const { detach } = await loadInstaller()
      expect(detach('cc')).toEqual({ key: 'cc', label: 'Claude Code', ok: true, message: 'detached' })
      const removeCall = execFileSync.mock.calls.find(c => c[0] === 'claude' && c[1]?.[1] === 'remove')!
      expect(removeCall[1]).toEqual(['mcp', 'remove', 'reevesagents-win'])
    })
  })
})

describe.runIf(process.platform === 'win32')('win32 installer hosts: gemini, kiro, copilot', () => {
  function wireWinEnv(installedBins: Record<string, string>) {
    execFileSync.mockImplementation((file: string, args: string[]) => {
      if (file === 'where') {
        const path = installedBins[args[0]!]
        if (path) return `${path}\r\n`
        throw new Error(`INFO: Could not find files for the given pattern(s).`)
      }
      return ''
    })
  }

  it('lists gemini, kiro, and copilot with installed state and runs attach/detach commands', async () => {
    wireWinEnv({
      gemini: 'C:\\Tools\\gemini.exe',
      'kiro-cli': 'C:\\Tools\\kiro-cli.exe',
      copilot: 'C:\\Tools\\copilot.exe',
    })
    const { attach, detach, hostStatus } = await loadInstaller()
    const statusByKey = new Map(hostStatus().map(h => [h.key, h]))

    expect(statusByKey.get('gemini')).toMatchObject({ key: 'gemini', bin: 'gemini', installed: true, manual: false })
    expect(statusByKey.get('kiro')).toMatchObject({ key: 'kiro', bin: 'kiro-cli', installed: true, manual: false })
    expect(statusByKey.get('copilot')).toMatchObject({ key: 'copilot', bin: 'copilot', installed: true, manual: false })

    expect(attach('gemini').ok).toBe(true)
    expect(detach('gemini').ok).toBe(true)
    const geminiCalls = execFileSync.mock.calls.filter(c => c[0] === 'C:\\Tools\\gemini.exe')
    expect(geminiCalls.some(c => c[1][0] === 'mcp' && c[1][1] === 'add' && c[1][2] === '--scope' && c[1][3] === 'user' && c[1][4] === 'reevesagents-win')).toBe(true)
    expect(geminiCalls.some(c => JSON.stringify(c[1]) === JSON.stringify(['mcp', 'remove', '--scope', 'user', 'reevesagents-win']))).toBe(true)

    expect(attach('kiro').ok).toBe(true)
    expect(detach('kiro').ok).toBe(true)
    const kiroCalls = execFileSync.mock.calls.filter(c => c[0] === 'C:\\Tools\\kiro-cli.exe')
    expect(kiroCalls.some(c => c[1].slice(0, 7).join(' ') === 'mcp add --name reevesagents-win --scope global --command')).toBe(true)
    expect(kiroCalls.some(c => JSON.stringify(c[1]) === JSON.stringify(['mcp', 'remove', '--name', 'reevesagents-win', '--scope', 'global']))).toBe(true)

    expect(attach('copilot').ok).toBe(true)
    expect(detach('copilot').ok).toBe(true)
    const copilotCalls = execFileSync.mock.calls.filter(c => c[0] === 'C:\\Tools\\copilot.exe')
    expect(copilotCalls.some(c => c[1].slice(0, 4).join(' ') === 'mcp add reevesagents-win --')).toBe(true)
    expect(copilotCalls.some(c => JSON.stringify(c[1]) === JSON.stringify(['mcp', 'remove', 'reevesagents-win']))).toBe(true)
  })
})
