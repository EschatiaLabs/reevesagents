import { useState } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { render } from 'ink-testing-library'
import stripAnsi from 'strip-ansi'
import { loadConfig, saveConfig } from '../../../src/core/config.js'
import { NewRunWorker } from '../../../src/surfaces/tui/screens/newrun/NewRunWorker.js'
import * as RouterModule from '../../../src/surfaces/tui/router.js'
import * as WizardModule from '../../../src/surfaces/tui/contexts/WizardContext.js'
import { ToastProvider } from '../../../src/surfaces/tui/contexts/ToastContext.js'
import { LanguageProvider } from '../../../src/surfaces/tui/contexts/LanguageContext.js'
import { WizardProvider } from '../../../src/surfaces/tui/contexts/WizardContext.js'

const viewport = vi.hoisted(() => ({
  current: { columns: 100, rows: 24 },
}))

vi.mock('ink', async () => {
  const actual = await vi.importActual<typeof import('ink')>('ink')
  return {
    ...actual,
    useWindowSize: () => viewport.current,
  }
})

function setViewport(columns: number, rows: number): void {
  viewport.current = { columns, rows }
}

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
            extraArgs: '',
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

  afterEach(() => {
    setViewport(100, 24)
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

  it('renders Permissions and Auth on separate rows at 100x24 for a Claude Code worker', () => {
    setViewport(100, 24)
    const { lastFrame, unmount } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    try {
      const frame = stripAnsi(lastFrame() ?? '')
      const lines = frame.split('\n')
      const permIdx = lines.findIndex(line => line.includes('Permissions'))
      const authIdx = lines.findIndex(line => /\bAuth\b/.test(line))

      expect(frame).not.toContain('Authissions')
      expect(frame).not.toContain('Modelrovider')
      expect(permIdx).toBeGreaterThanOrEqual(0)
      expect(authIdx).toBeGreaterThan(permIdx)
      expect(lines[permIdx]).toContain('‹ Ask first ›')
      expect(lines[authIdx]).toContain('‹ Default login ›')
      expect(lines.length).toBeLessThanOrEqual(24)
    } finally {
      unmount()
    }
  })

  it('renders localized Permissions and Auth on separate rows at 100x24 in German', () => {
    const configDir = mkdtempSync(join(tmpdir(), 'reeves-new-run-worker-de-'))
    vi.stubEnv('REEVES_CONFIG', join(configDir, 'config.json'))
    setViewport(100, 24)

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
      try {
        const frame = stripAnsi(lastFrame() ?? '')
        const lines = frame.split('\n')
        const permIdx = lines.findIndex(line => line.includes('Berechtigungen'))
        const authIdx = lines.findIndex(line => /\bAuth\b/.test(line))

        expect(frame).not.toContain('Authchtigungen')
        expect(permIdx).toBeGreaterThanOrEqual(0)
        expect(authIdx).toBeGreaterThan(permIdx)
        expect(lines.length).toBeLessThanOrEqual(24)
      } finally {
        unmount()
      }
    } finally {
      vi.unstubAllEnvs()
      rmSync(configDir, { recursive: true, force: true })
    }
  })

  it('keeps rows separate at 22 rows and in the 16-row compact layout', () => {
    setViewport(100, 22)
    const standard = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    try {
      const frame22 = stripAnsi(standard.lastFrame() ?? '')
      const lines22 = frame22.split('\n')
      const providerIdx = lines22.findIndex(line => line.includes('Provider'))
      const modelIdx = lines22.findIndex(line => line.includes('Model'))
      const permIdx = lines22.findIndex(line => line.includes('Permissions'))
      const authIdx = lines22.findIndex(line => /\bAuth\b/.test(line))

      expect(frame22).not.toContain('Modelrovider')
      expect(frame22).not.toContain('Authissions')
      expect(providerIdx).toBeGreaterThanOrEqual(0)
      expect(modelIdx).toBeGreaterThan(providerIdx)
      expect(permIdx).toBeGreaterThan(modelIdx)
      expect(authIdx).toBeGreaterThan(permIdx)
      expect(lines22.length).toBeLessThanOrEqual(22)
    } finally {
      standard.unmount()
    }

    setViewport(100, 16)
    const compact = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    try {
      const frame16 = stripAnsi(compact.lastFrame() ?? '')
      const lines16 = frame16.split('\n')
      const modelIdx = lines16.findIndex(line => line.includes('Model'))
      const promptIdx = lines16.findIndex(line => line.includes('Prompt'))

      expect(modelIdx).toBeGreaterThanOrEqual(0)
      expect(promptIdx).toBeGreaterThan(modelIdx)
      expect(lines16[modelIdx]).not.toContain('Prompt')
      expect(lines16.length).toBeLessThanOrEqual(16)
    } finally {
      compact.unmount()
    }
  })

  it('clamps a long multiline Prompt that alone exceeds the available body height', async () => {
    const longPrompt = Array.from({ length: 25 }, (_, idx) => `prompt-line-${idx + 1}`).join('\n')
    vi.spyOn(WizardModule, 'useWizard').mockReturnValue({
      state: {
        name: 'test-run',
        workingDir: '/tmp',
        presetName: null,
        root: { nickname: 'root', provider: 'cc', model: '', prompt: '', workingDir: '/tmp', permissions: 'ask', authMode: 'default', effort: 'default', extraArgs: '' },
        workers: [
          {
            nickname: 'worker1',
            provider: 'cc',
            model: 'claude-3-5-sonnet',
            prompt: longPrompt,
            workingDir: '/tmp',
            permissions: 'ask',
            authMode: 'default',
            effort: 'default',
            extraArgs: '',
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

    setViewport(100, 24)
    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    try {
      const initialFrame = stripAnsi(lastFrame() ?? '')
      expect(initialFrame.split('\n').length).toBeLessThanOrEqual(24)

      for (let i = 0; i < 3; i++) {
        stdin.write('\u001B[B')
        await new Promise(resolve => setTimeout(resolve, 15))
      }

      await vi.waitFor(() => {
        const frame = stripAnsi(lastFrame() ?? '')
        const lines = frame.split('\n')
        const promptHeaderIdx = lines.findIndex(line => line.includes('❯') && line.includes('Prompt'))
        const tailIdx = lines.findIndex(line => line.includes('prompt-line-25'))
        const sectionEndIdx = lines.findIndex(line => line.includes('╰'))

        expect(promptHeaderIdx).toBeGreaterThanOrEqual(0)
        expect(tailIdx).toBeGreaterThan(promptHeaderIdx)
        expect(sectionEndIdx).toBeGreaterThan(tailIdx)
        expect(frame).toContain('optional initial prompt')
        expect(lines.length).toBeLessThanOrEqual(24)
      })

      stdin.write('\r')
      await vi.waitFor(() => {
        const editFrame = stripAnsi(lastFrame() ?? '')
        expect(editFrame).toContain('Prompt')
        expect(editFrame).toContain('prompt-line-25_')
        expect(editFrame.split('\n').length).toBeLessThanOrEqual(24)
      })
    } finally {
      unmount()
    }

    setViewport(40, 12)
    const compact = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )
    try {
      for (let i = 0; i < 3; i++) {
        compact.stdin.write('\u001B[B')
        await new Promise(resolve => setTimeout(resolve, 15))
      }
      await vi.waitFor(() => {
        const compactFrame = stripAnsi(compact.lastFrame() ?? '')
        const lines = compactFrame.split('\n')
        expect(compactFrame).toContain('Prompt')
        expect(compactFrame).toContain('prompt-line-25')
        expect(lines.length).toBeLessThanOrEqual(12)
      })
    } finally {
      compact.unmount()
    }
  })

  it('reaches every field, the model picker, and every action via keyboard navigation at 100x24', async () => {
    setViewport(100, 24)
    let latestModel = ''

    function StatefulWorkerHarness() {
      const [workerState, setWorkerState] = useState({
        nickname: 'worker1',
        provider: 'cc' as const,
        model: '',
        prompt: 'worker task',
        workingDir: '/tmp',
        permissions: 'ask' as const,
        authMode: 'default' as const,
        effort: 'default' as const,
        extraArgs: '',
      })
      latestModel = workerState.model
      vi.mocked(WizardModule.useWizard).mockReturnValue({
        state: {
          name: 'test-run',
          workingDir: '/tmp',
          presetName: null,
          root: { ...workerState, nickname: 'root' },
          workers: [workerState],
        },
        update: vi.fn(),
        updateRoot: vi.fn(),
        updateWorker: (_idx: number, patch: Partial<typeof workerState>) => {
          setWorkerState(prev => ({ ...prev, ...patch }))
        },
        addWorker: vi.fn(() => 0),
        removeWorker: vi.fn(),
        reset: vi.fn(),
      } as any)
      return <NewRunWorker />
    }

    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <WizardProvider>
          <StatefulWorkerHarness />
        </WizardProvider>
      </ToastProvider>
    )

    const assertSelectedRow = async (expected: string) => {
      await vi.waitFor(() => {
        const frame = stripAnsi(lastFrame() ?? '')
        const lines = frame.split('\n')
        const focused = lines.find(line => line.includes('❯'))
        expect(focused).toBeDefined()
        expect(focused).toContain(expected)
        expect(frame).not.toContain('Authissions')
        expect(frame).not.toContain('Modelrovider')
        expect(lines.length).toBeLessThanOrEqual(24)
      })
    }

    try {
      await assertSelectedRow('Nickname')

      const orderedRows = [
        { id: 'provider', expected: 'Provider' },
        { id: 'model', expected: 'Model' },
        { id: 'prompt', expected: 'Prompt' },
        { id: 'workingDir', expected: 'Working Dir' },
        { id: 'permissions', expected: '‹ Ask first ›' },
        { id: 'authMode', expected: '‹ Default login ›' },
        { id: 'effort', expected: 'Effort' },
        { id: 'extraArgs', expected: 'Extra Args' },
        { id: 'save', expected: 'Done' },
        { id: 'remove', expected: 'Remove This Agent' },
        { id: 'cancel', expected: 'Back' },
      ]

      for (const row of orderedRows) {
        stdin.write('\u001B[B')
        await assertSelectedRow(row.expected)

        if (row.id === 'model') {
          stdin.write('\r')
          await vi.waitFor(() => {
            const frame = stripAnsi(lastFrame() ?? '')
            expect(frame).toContain('Model Options')
            expect(frame.split('\n').length).toBeLessThanOrEqual(24)
          })
          stdin.write('\u001B[B')
          await new Promise(resolve => setTimeout(resolve, 15))
          stdin.write('\r')
          await vi.waitFor(() => {
            const frame = stripAnsi(lastFrame() ?? '')
            expect(frame).not.toContain('Model Options')
            expect(frame.split('\n').length).toBeLessThanOrEqual(24)
          })
          expect(latestModel).not.toBe('')
        }
      }

      for (const row of [...orderedRows.slice(0, -1).reverse(), { id: 'nickname', expected: 'Nickname' }]) {
        stdin.write('\u001B[A')
        await assertSelectedRow(row.expected)
      }
    } finally {
      unmount()
    }
  })

  it('preserves the full unpaged layout on a large terminal', async () => {
    setViewport(120, 40)
    const { stdin, lastFrame, unmount } = render(
      <ToastProvider>
        <WizardProvider>
          <NewRunWorker />
        </WizardProvider>
      </ToastProvider>
    )

    try {
      const frame = stripAnsi(lastFrame() ?? '')
      for (const expected of [
        '3 / 4 · Agent',
        'Nickname *',
        'Provider',
        'Model',
        'Prompt',
        'Working Dir',
        'Permissions',
        'Auth',
        'Effort',
        'Extra Args',
        'Actions',
        'Done',
        'Remove This Agent',
        'Back',
      ]) {
        expect(frame).toContain(expected)
      }

      stdin.write('\u001B[B')
      await new Promise(resolve => setTimeout(resolve, 15))
      stdin.write('\u001B[B')
      await new Promise(resolve => setTimeout(resolve, 15))
      stdin.write('\r')
      await vi.waitFor(() => {
        const pickerFrame = stripAnsi(lastFrame() ?? '')
        expect(pickerFrame).toContain('Model Options')
        expect(pickerFrame).toContain('Nickname *')
        expect(pickerFrame).toContain('Actions')
        expect(pickerFrame).toContain('Back')
      })
    } finally {
      unmount()
    }
  })
})
