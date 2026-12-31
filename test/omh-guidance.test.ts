import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { Command } from 'commander'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AgentLaunchConfig, SpawnWorkerRequest, StartRunRequest } from '../src/core/runtime.js'

const fixture = vi.hoisted(() => ({ run: { id: 'run_guidance_fixture', name: 'guidance' } }))
vi.mock('../src/core/providers.js', async original => {
  const actual = await original<typeof import('../src/core/providers.js')>()
  return { ...actual, detectAvailable: () => Object.fromEntries(actual.PROVIDERS.map(provider => [provider, true])) }
})
vi.mock('../src/core/runtime.js', async original => {
  const actual = await original<typeof import('../src/core/runtime.js')>()
  return {
    ...actual,
    startRun: vi.fn((request: StartRunRequest) => ({
      run: fixture.run,
      agents: [request.root, ...(request.workers ?? [])].map((config: AgentLaunchConfig, index) => ({
        id: `agent_guidance_${index}`, provider: config.provider,
        nickname: config.nickname ?? config.provider, role: index === 0 ? 'root' : 'worker',
      })),
    })),
    spawnWorkers: vi.fn((configs: SpawnWorkerRequest[]) => configs.map(config => ({
      id: 'agent_guidance_added', provider: config.provider, nickname: config.nickname ?? config.provider, role: 'worker',
    }))),
  }
})
vi.mock('../src/surfaces/cli/helpers.js', async original => {
  const actual = await original<typeof import('../src/surfaces/cli/helpers.js')>()
  return { ...actual, resolveRun: () => fixture.run }
})
import { registerAdd, registerSpawn } from '../src/surfaces/cli/run.js'
import { buildCommand } from '../src/core/providers.js'
import { PROVIDER_REGISTRY } from '../src/core/provider-registry.js'

let lines: string[]
beforeEach(() => { lines = []; vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => { lines.push(args.map(String).join(' ')) }) })
afterEach(() => { vi.restoreAllMocks() })
async function run(args: string[]): Promise<string> {
  const program = new Command(); program.exitOverride()
  registerSpawn(program); registerAdd(program)
  await program.parseAsync(args, { from: 'user' })
  return lines.join('\n')
}

describe('OMH launch guidance', () => {
  it.each(['spawn', 'add'])('describes the OMH exceptions in %s option help', name => {
    const program = new Command()
    registerSpawn(program); registerAdd(program)
    const command = program.commands.find(candidate => candidate.name() === name)!
    expect(command.options.find(option => option.long === '--prompt')?.description).toMatch(/OMH.*manual|manual.*OMH/i)
    expect(command.options.find(option => option.long === '--skip')?.description).toMatch(/OMH.*profile/i)
  })

  it.each([
    ['spawn', 'omh', '--prompt', 'task'],
    ['spawn', 'omh', '--run', fixture.run.id, '--prompt', 'task'],
    ['add', 'omh', '--run', fixture.run.id, '--prompt', 'task'],
    ['spawn', 'omh', '--skip', '--prompt', 'task'],
  ])('describes manual delivery and profile-owned permissions for %j', async (...args) => {
    const output = await run(args)
    expect(output).not.toContain('re-run with --skip to launch past them')
    expect(output).toMatch(/OMH.*manual/i)
    expect(output).toMatch(/OMH.*profile/i)
    expect(output).toContain('--skip does not bypass OMH')
    expect(buildCommand({ provider: 'omh', model: '', permissions: 'skip' })).toEqual(['omh'])
  })

  it('limits the skip recommendation to non-OMH agents in a mixed run', async () => {
    const output = await run(['spawn', 'cc', 'omh', '--prompt', 'task'])
    expect(output).toContain('non-OMH agents may pause')
    expect(output).toContain('--skip does not bypass OMH')
  })

  it('keeps the existing recommendation for other providers', async () => {
    const output = await run(['spawn', 'cc', '--prompt', 'task'])
    expect(output).toContain('agents may pause on their own permission prompts; re-run with --skip to launch past them')
    expect(output).not.toContain('OMH:')
  })

  it('keeps JSON output free of human guidance', async () => {
    const output = await run(['spawn', 'omh', '--prompt', 'task', '--json'])
    expect(JSON.parse(output)).toMatchObject({ run: { id: fixture.run.id }, agents: [{ provider: 'omh' }] })
  })
})

describe('OMH guidance in the translated READMEs', () => {
  const dir = join(process.cwd(), 'docs', 'i18n')
  const pages = readdirSync(dir).filter(name => /^README\..+\.md$/.test(name)).sort()

  it('covers every translated README', () => {
    expect(pages).toEqual([
      'README.ar.md', 'README.de.md', 'README.es.md', 'README.fr.md', 'README.it.md',
      'README.pt.md', 'README.ru.md', 'README.tr.md', 'README.zh-Hans.md',
    ])
  })

  it.each(pages)('%s names OMH, Amp, Auggie, and OMH manual task delivery', page => {
    const text = readFileSync(join(dir, page), 'utf-8')
    expect(text).toContain('Oh My Hermes')
    expect(text).toContain('`omh`')
    expect(text).toContain(PROVIDER_REGISTRY.amp.displayName)
    expect(text).toContain(PROVIDER_REGISTRY.auggie.displayName)
    expect(text).toContain('`reevesagents send <agent-id> "text"`')
    expect(text).toContain('`reevesagents key <agent-id> enter`')
  })
})

describe('OMH, Amp, and Auggie in the user guide provider inventories', () => {
  const guides = ['', '.ar', '.de', '.es', '.fr', '.it', '.pt', '.ru', '.tr', '.zh-Hans'].map(suffix => `GUIDE${suffix}.md`)
  const requiredNames = [
    PROVIDER_REGISTRY.omh.displayName,
    PROVIDER_REGISTRY.amp.displayName,
    PROVIDER_REGISTRY.auggie.displayName,
  ]

  it.each(guides)('%s lists OMH, Amp, and Auggie in its overview and prerequisite inventories', file => {
    const text = readFileSync(join(process.cwd(), 'docs', file), 'utf-8')
    // A list item keeps its wrapped lines, which start with two spaces.
    const inventories = text.split(/\n(?! {2})/).filter(item => item.includes('Hermes') && item.includes('Rovo CLI'))
    expect(inventories).toHaveLength(2)
    for (const inventory of inventories) {
      for (const name of requiredNames) expect(inventory).toContain(name)
    }
  })
})
