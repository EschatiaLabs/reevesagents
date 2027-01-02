import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { render } from 'ink-testing-library'
import { loadConfig, saveConfig } from '../../../src/core/config.js'
import { NewRunWorker } from '../../../src/surfaces/tui/screens/newrun/NewRunWorker.js'
import * as RouterModule from '../../../src/surfaces/tui/router.js'
import * as WizardModule from '../../../src/surfaces/tui/contexts/WizardContext.js'
import { ToastProvider } from '../../../src/surfaces/tui/contexts/ToastContext.js'
import { LanguageProvider } from '../../../src/surfaces/tui/contexts/LanguageContext.js'
import { WizardProvider } from '../../../src/surfaces/tui/contexts/WizardContext.js'

vi.mock('ink', async (importOriginal) => ({
  ...await importOriginal<typeof import('ink')>(),
  useWindowSize: () => ({ columns: 140, rows: 40 }),
}))
vi.mock('../../../src/surfaces/tui/router.js')
vi.mock('../../../src/surfaces/tui/contexts/WizardContext.js', async () => {
  const actual = await vi.importActual('../../../src/surfaces/tui/contexts/WizardContext.js')
  return {
    ...actual,
    useWizard: vi.fn(),
  }
})

describe('NewRunWorker', () => {
  beforeEach(() => {
    vi.spyOn(RouterModule, 'useRouter').mockReturnValue({
      push: vi.fn(),
      pop: vi.fn(),
      replace: vi.fn(),
      forward: vi.fn(),
      screen: 'NewRunWorker',
      selectedRunId: null,
      setSelectedRunId: vi.fn(),
      selectedAgentId: null,
      setSelectedAgentId: vi.fn(),
      selectedWorkerIdx: 0,
      setSelectedWorkerIdx: vi.fn(),
      canBack: false,
      canForward: false,
    } as any)

    vi.spyOn(WizardModule, 'useWizard').mockReturnValue({
      state: {
        name: 'test-run',
        workingDir: '/tmp',
        presetName: null,
        root: {
          nickname: 'root',
          provider: 'cc',
          model: 'claude-3-5-sonnet',
          prompt: 'test prompt',
          workingDir: '/tmp',
          permissions: 'ask',
          authMode: 'default',
          effort: 'default',
        },
        workers: [
          {
            nickname: 'worker1',
            provider: 'cc',
            model: 'claude-3-5-sonnet',
            prompt: 'worker task',
            workingDir: '/tmp',
            permissions: 'ask',
            authMode: 'default',
            effort: 'default',
          },
        ],
      },
      update: vi.fn(),
      updateRoot: vi.fn(),
      updateWorker: vi.fn(),
      addWorker: vi.fn(() => 0),
      removeWorker: vi.fn(),
      reset: vi.fn(),
    } as any)
  })

  it('renders without crashing', () => {
    const { lastFrame } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    const output = lastFrame()
    expect(output).toContain('Agent')
  })

  it('shows the Auth picker for a cc worker', () => {
    const { lastFrame } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    const output = lastFrame()!
    expect(output).toContain('Auth')
    expect(output).toContain('Default login')
  })

  it('localizes the permission and auth values and the selected permission hint', async () => {
    const configDir = mkdtempSync(join(tmpdir(), 'reeves-new-run-worker-'))
    vi.stubEnv('REEVES_CONFIG', join(configDir, 'config.json'))
    try {
      const config = loadConfig()
      config.global.language = 'de'
      saveConfig(config)
      const { lastFrame, stdin, unmount } = render(
        <LanguageProvider>
          <ToastProvider>
            <WizardProvider>
              <NewRunWorker />
            </WizardProvider>
          </ToastProvider>
        </LanguageProvider>
      )
      try {
        // Permissions is the sixth field. Wait for each input to update the frame.
        for (let i = 0; i < 5; i++) {
          const before = lastFrame()
          stdin.write('\u001B[B')
          await vi.waitFor(() => expect(lastFrame()).not.toBe(before))
        }

        const output = lastFrame()
        expect(output).toContain('Erst fragen')
        expect(output).toContain('Provider fragt vor sensiblen Aktionen')
        expect(output).toContain('Standard-Login')
        expect(output).toContain('Authentifizierung')
        expect(output).not.toContain('Ask first')
        expect(output).not.toContain('Default login')
      } finally {
        unmount()
      }
    } finally {
      vi.unstubAllEnvs()
      rmSync(configDir, { recursive: true, force: true })
    }
  })

  it('hides the Auth picker for a non-cc provider', () => {
    vi.spyOn(WizardModule, 'useWizard').mockReturnValue({
      state: {
        name: 'test-run',
        workingDir: '/tmp',
        presetName: null,
        root: { nickname: 'root', provider: 'cc', model: '', prompt: '', workingDir: '/tmp', permissions: 'ask', authMode: 'default', effort: 'default' },
        workers: [
          { nickname: 'worker1', provider: 'kimi', model: '', prompt: '', workingDir: '/tmp', permissions: 'ask', authMode: 'default', effort: 'default' },
        ],
      },
      update: vi.fn(),
      updateRoot: vi.fn(),
      updateWorker: vi.fn(),
      addWorker: vi.fn(() => 0),
      removeWorker: vi.fn(),
      reset: vi.fn(),
    } as any)

    const { lastFrame } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    const output = lastFrame()!
    expect(output).not.toContain('Auth')
  })

  it('shows the launch flags field in the selected language', () => {
    const configDir = mkdtempSync(join(tmpdir(), 'reeves-new-run-worker-'))
    vi.stubEnv('REEVES_CONFIG', join(configDir, 'config.json'))
    try {
      const config = loadConfig()
      config.global.language = 'de'
      saveConfig(config)
      const { lastFrame, unmount } = render(
        <LanguageProvider>
          <ToastProvider>
            <WizardProvider>
              <NewRunWorker />
            </WizardProvider>
          </ToastProvider>
        </LanguageProvider>
      )
      const output = lastFrame()
      unmount()

      expect(output).toContain('Zusätzliche Flags')
      expect(output).not.toContain('Extra Args')
    } finally {
      vi.unstubAllEnvs()
      rmSync(configDir, { recursive: true, force: true })
    }
  })
})
