import { describe, it, expect, beforeEach, vi } from 'vitest'
import { stripVTControlCharacters } from 'node:util'
import { render } from 'ink-testing-library'
import { loadConfig, saveConfig } from '../../../src/core/config.js'
import { NewRunWorkers } from '../../../src/surfaces/tui/screens/newrun/NewRunWorkers.js'
import * as RouterModule from '../../../src/surfaces/tui/router.js'
import * as WizardModule from '../../../src/surfaces/tui/contexts/WizardContext.js'
import { LanguageProvider } from '../../../src/surfaces/tui/contexts/LanguageContext.js'
import { ToastProvider } from '../../../src/surfaces/tui/contexts/ToastContext.js'
import { WizardProvider } from '../../../src/surfaces/tui/contexts/WizardContext.js'

vi.mock('../../../src/surfaces/tui/router.js')
vi.mock('../../../src/surfaces/tui/contexts/WizardContext.js', async () => {
  const actual = await vi.importActual('../../../src/surfaces/tui/contexts/WizardContext.js')
  return {
    ...actual,
    useWizard: vi.fn(),
  }
})

describe('NewRunWorkers', () => {
  beforeEach(() => {
    vi.spyOn(RouterModule, 'useRouter').mockReturnValue({
      push: vi.fn(),
      pop: vi.fn(),
      replace: vi.fn(),
      forward: vi.fn(),
      screen: 'NewRunWorkers',
      selectedRunId: null,
      setSelectedRunId: vi.fn(),
      selectedAgentId: null,
      setSelectedAgentId: vi.fn(),
      selectedWorkerIdx: null,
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
        workers: [],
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
          <NewRunWorkers />
        </WizardProvider>
      </ToastProvider>
    )

    const output = lastFrame()
    expect(output).toContain('Agents')
  })

  it('localizes the empty worker prompt fallback in German and Turkish and keeps English and runtime prompts unchanged', () => {
    const workers = [
      {
        nickname: 'worker-empty',
        provider: 'codex',
        model: '',
        prompt: '',
        workingDir: '/tmp',
        permissions: 'ask',
        authMode: 'default',
        effort: 'default',
      },
      {
        nickname: 'worker-set',
        provider: 'cc',
        model: 'sonnet',
        prompt: 'build the API layer',
        workingDir: '/tmp',
        permissions: 'ask',
        authMode: 'default',
        effort: 'default',
      },
    ]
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
        workers,
      },
      update: vi.fn(),
      updateRoot: vi.fn(),
      updateWorker: vi.fn(),
      addWorker: vi.fn(() => 0),
      removeWorker: vi.fn(),
      reset: vi.fn(),
    } as any)

    const cases = [
      { language: 'en' as const, fallback: '(no prompt set)' },
      { language: 'de' as const, fallback: '(kein Prompt gesetzt)' },
      { language: 'tr' as const, fallback: '(prompt ayarlanmadı)' },
    ]
    for (const testCase of cases) {
      const config = loadConfig()
      config.global.language = testCase.language
      saveConfig(config)
      const { lastFrame, unmount } = render(
        <LanguageProvider>
          <ToastProvider>
            <WizardProvider>
              <NewRunWorkers />
            </WizardProvider>
          </ToastProvider>
        </LanguageProvider>,
      )
      const output = stripVTControlCharacters(lastFrame() ?? '')
      expect(output).toContain(testCase.fallback)
      expect(output).toContain('build the API layer')
      if (testCase.language !== 'en') {
        expect(output).not.toContain('(no prompt set)')
      }
      unmount()
    }
  })
})
