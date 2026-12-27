import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { NewRunReview } from '../../../src/surfaces/tui/screens/newrun/NewRunReview.js'
import * as RouterModule from '../../../src/surfaces/tui/router.js'
import * as WizardModule from '../../../src/surfaces/tui/contexts/WizardContext.js'
import { ToastProvider } from '../../../src/surfaces/tui/contexts/ToastContext.js'
import { WizardProvider } from '../../../src/surfaces/tui/contexts/WizardContext.js'

vi.mock('ink', async (importOriginal) => ({
  ...await importOriginal<typeof import('ink')>(),
  useWindowSize: () => ({ columns: 100, rows: 40 }),
}))
vi.mock('../../../src/surfaces/tui/router.js')
vi.mock('../../../src/surfaces/tui/contexts/WizardContext.js', async () => {
  const actual = await vi.importActual('../../../src/surfaces/tui/contexts/WizardContext.js')
  return {
    ...actual,
    useWizard: vi.fn(),
  }
})

const originalPlatform = process.platform

function setPlatform(value: typeof originalPlatform): void {
  Object.defineProperty(process, 'platform', { value, configurable: true })
}

describe('NewRunReview', () => {
  afterEach(() => setPlatform(originalPlatform))

  beforeEach(() => {
    vi.spyOn(RouterModule, 'useRouter').mockReturnValue({
      push: vi.fn(),
      pop: vi.fn(),
      replace: vi.fn(),
      forward: vi.fn(),
      screen: 'NewRunReview',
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
          extraArgs: '',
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
          <NewRunReview />
        </WizardProvider>
      </ToastProvider>
    )

    const output = lastFrame()
    expect(output).toContain('Review')
  })

  it.each([
    ['win32', 'Planned Winmux Windows'],
    ['darwin', 'Planned Tmux Windows'],
    ['linux', 'Planned Tmux Windows'],
  ] as const)('labels the planned windows with the multiplexer of the platform on %s', (platform, expected) => {
    setPlatform(platform)
    const { lastFrame } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunReview />
        </WizardProvider>
      </ToastProvider>
    )
    expect(lastFrame()).toContain(expected)
  })
})
