// Preset commands: presets, show-preset, save-preset, delete-preset, start-preset.

import type { Command } from 'commander'
import { listPresets, savePresetFromRun, deletePreset } from '../../core/store.js'
import { startRunFromPreset } from '../../core/runtime.js'
import { resolveRun, requireDestructiveConfirmation } from './helpers.js'
import { printSpawnJson } from './run.js'

export function registerPresets(program: Command): void {
  program
    .command('presets')
    .description('list saved presets')
    .option('--json', 'output JSON array')
    .action((opts) => {
      const presets = listPresets()
      if (opts.json) {
        console.log(JSON.stringify(presets, null, 2))
        return
      }
      if (presets.length === 0) {
        console.log('no presets')
        return
      }
      for (const preset of presets) {
        console.log(`${preset.name.padEnd(24)}  ${String(1 + preset.workers.length).padStart(2)} agents  ${preset.description}`)
      }
    })
}

export function registerShowPreset(program: Command): void {
  program
    .command('show-preset <name>')
    .description('show the slots of one saved preset')
    .option('--json', 'output the preset as JSON')
    .action((name: string, opts) => {
      try {
        const preset = listPresets().find(preset => preset.name === name)
        if (!preset) throw new Error(`preset not found: ${name}`)
        if (opts.json) {
          console.log(JSON.stringify(preset, null, 2))
          return
        }
        console.log(preset.name)
        if (preset.description) console.log(preset.description)
        for (const [index, slot] of [preset.root, ...preset.workers].entries()) {
          const role = index === 0 ? 'root' : 'worker'
          console.log(`${role.padEnd(6)}  ${slot.nickname_template}  ${slot.provider}  ${slot.model || 'default'}  effort ${slot.effort}  auth ${slot.auth_mode}  permissions ${slot.permissions}  cwd ${slot.working_dir || 'default'}`)
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerSavePreset(program: Command): void {
  program
    .command('save-preset <run-id> <name> [description...]')
    .description('save a run as a reusable preset')
    .option('--json', 'output the saved preset as JSON')
    .action((runId: string, name: string, description: string[], opts) => {
      try {
        const run = resolveRun(runId)
        const tree = savePresetFromRun(run.id, name, description.join(' '))
        if (opts.json) {
          console.log(JSON.stringify(tree, null, 2))
          return
        }
        console.log(`saved preset ${tree.name}  ${1 + tree.workers.length} agents`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerDeletePreset(program: Command): void {
  program
    .command('delete-preset <name>')
    .description('delete a saved preset')
    .option('-y, --yes', 'confirm delete')
    .option('--json', 'output JSON')
    .action((name: string, opts) => {
      try {
        requireDestructiveConfirmation(opts, 'delete preset')
        const preset = listPresets().find(preset => preset.name === name)
        if (!preset) throw new Error(`preset not found: ${name}`)
        deletePreset(name)
        if (opts.json) {
          console.log(JSON.stringify(preset, null, 2))
          return
        }
        console.log(`deleted preset ${name}`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}

export function registerStartPreset(program: Command): void {
  program
    .command('start-preset <name>')
    .description('start a run from a saved preset')
    .option('--name <name>', 'override the run name')
    .option('--cwd <dir>', 'working directory', process.cwd())
    .option('--json', 'output JSON with run and agent ids')
    .action((name: string, opts) => {
      try {
        if (!listPresets().some(preset => preset.name === name)) throw new Error(`preset not found: ${name}`)
        const result = startRunFromPreset(name, { name: opts.name, working_dir: opts.cwd })
        if (opts.json) {
          printSpawnJson(result.run, result.agents)
          return
        }
        console.log(`started ${result.run.id.slice(0, 8)}  ${result.run.name}  ${result.agents.length} agents`)
      } catch (err) {
        console.error(err instanceof Error ? err.message : String(err))
        process.exit(1)
      }
    })
}
