import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { loadConfig, saveConfig } from '../../src/core/config.js'
import { Router } from '../../src/surfaces/tui/router.js'

const viewport = vi.hoisted(() => ({ current: { columns: 100, rows: 24 } }))

vi.mock('ink', async () => {
  const actual = await vi.importActual<typeof import('ink')>('ink')
  return { ...actual, useWindowSize: () => viewport.current }
})

const waitForInput = () => new Promise(resolve => setTimeout(resolve, 50))

describe('Reference screen', () => {
  beforeEach(() => {
    viewport.current = { columns: 100, rows: 24 }
  })

  it('renders a scrollable reference with a Back action', async () => {
    const { lastFrame, stdin, unmount } = render(<Router initialScreen="Reference" />)

    expect(lastFrame() ?? '').toContain('Reference')
    expect(lastFrame() ?? '').toContain('TUI Pages')
    expect(lastFrame() ?? '').toContain('Back')

    for (let i = 0; i < 28; i++) {
      stdin.write('\u001B[B')
      await waitForInput()
    }

    const frame = lastFrame() ?? ''
    expect(frame).toContain('Roles')
    expect(frame).toContain('Human')
    expect(frame).toContain('Back')
    unmount()
  })

  it('shows the new pages and CLI descriptions in Turkish', async () => {
    const config = loadConfig()
    config.global.language = 'tr'
    saveConfig(config)
    const { lastFrame, stdin, unmount } = render(<Router initialScreen="Reference" />)

    try {
      const frames = [lastFrame() ?? '']
      for (let i = 0; i < 28; i++) {
        stdin.write('\u001B[B')
        await waitForInput()
        frames.push(lastFrame() ?? '')
      }

      const rows = frames.join('\n')
      expect(rows).toMatch(/Hazır Ayarlar[^\n]*Hazır ekipleri/)
      expect(rows).toMatch(/Agent Kontrolü[^\n]*MCP/)
      expect(rows).toMatch(/Onaylar[^\n]*Onay isteklerini/)
      expect(rows).toMatch(/Web UI başlat[^\n]*tarayıcıdaki agent arayüzünü/)
      expect(rows).toMatch(/\bweb\b[^\n]*Web arayüzünü/)
      expect(rows).toMatch(/\badd\b[^\n]*Run'a agent/)
      expect(rows).toMatch(/send \/ key[^\n]*Metin veya tuş/)
      expect(rows).toMatch(/\bwait\b[^\n]*Agent boşta/)
      expect(rows).toMatch(/attach \/ hosts[^\n]*MCP bağla, CLI/)
      expect(rows).toMatch(/\bapprovals\b[^\n]*Bekleyen onayları/)
    } finally {
      unmount()
    }
  })

  it('localizes the short non-scrolling status label in German and Turkish and keeps English unchanged', () => {
    viewport.current = { columns: 100, rows: 50 }
    const cases = [
      { language: 'en' as const, status: 'ReevesAgents reference' },
      { language: 'de' as const, status: 'ReevesAgents-Referenz' },
      { language: 'tr' as const, status: 'ReevesAgents referansı' },
    ]
    for (const testCase of cases) {
      const config = loadConfig()
      config.global.language = testCase.language
      saveConfig(config)
      const { lastFrame, unmount } = render(<Router initialScreen="Reference" />)
      const frame = lastFrame() ?? ''
      expect(frame).toContain(testCase.status)
      if (testCase.language !== 'en') {
        expect(frame).not.toContain('ReevesAgents reference')
      }
      unmount()
    }
  })
})
