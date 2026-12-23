import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLButtonElement, type HTMLElement, type HTMLTextAreaElement, type IKeyboardEventInit, type KeyboardEvent } from 'happy-dom'
import { expect, it, vi } from 'vitest'
import { localeCatalog } from '../../src/i18n/catalog.js'

const root = join(process.cwd(), 'src/surfaces/webui/client')
const read = (file: string) => readFileSync(join(root, file), 'utf8')

it('navigates agent cards without taking keys from the terminal', async () => {
  const window = new Window({ url: 'http://localhost' })
  try {
    const { document } = window
    document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
      .replace(/<script[^>]*><\/script>/g, '')
    window.localStorage.setItem('reeves.welcomed', '1')

    class Events {}
    const terminalInputs: HTMLTextAreaElement[] = []
    class TerminalMock {
      options = {}
      cols = 80
      rows = 24
      loadAddon = vi.fn()
      write = vi.fn()
      dispose = vi.fn()
      onData = vi.fn()
      open(host: HTMLElement) {
        const input = document.createElement('textarea')
        terminalInputs.push(input)
        host.appendChild(input)
      }
      focus() { terminalInputs.at(-1)!.focus() }
    }
    class FitMock { fit = vi.fn() }
    class ResizeObserverMock {
      observe = vi.fn()
      disconnect = vi.fn()
    }
    class WebSocketMock {
      static OPEN = 1
      readyState = 0
      onopen: (() => void) | null = null
      onmessage: ((_event: { data: string }) => void) | null = null
      onerror: (() => void) | null = null
      onclose: (() => void) | null = null
      send = vi.fn()
      readonly url: string
      constructor(url: string) {
        this.url = url
        sockets.push(this)
      }
      close() { this.readyState = 3 }
    }
    const sockets: WebSocketMock[] = []

    const response = (data: unknown) => ({ ok: true, text: async () => JSON.stringify(data) })
    const agent = (id: string, nickname: string) => ({
      id,
      nickname,
      provider: 'cc',
      provider_label: 'Claude Code',
      model: 'sonnet',
      role: 'root',
      auth_mode: 'default',
      effort: 'default',
      status: 'working',
      attention: null,
      headless: false,
      hasWindow: true,
      canAttach: true,
      canKill: false,
      canDelete: false,
      disabledReason: null,
      monogram: nickname[0]!.toUpperCase(),
      color: '#888',
      task: '',
    })
    const state = {
      providers: [],
      language: { current: 'de', translations: (() => {
        const translations: Record<string, string> = { ...localeCatalog('de') }
        delete translations['web.shortcutExitTerminal']
        return translations
      })() },
      runs: [{
        id: 'r1',
        name: 'run-r1',
        status: 'running',
        working_dir: '/tmp',
        canStop: false,
        canDelete: false,
        flow: null,
        terminals: [agent('a1', 'alpha'), agent('a2', 'beta')],
      }],
    }
    const fetch = vi.fn(async (url: string) => {
      if (url === '/api/state') return response(state)
      return response(null)
    })

    for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
      new Function(
        'window', 'document', 'fetch', 'EventSource', 'globalThis',
        'Terminal', 'FitAddon', 'WebSocket', 'ResizeObserver', 'location', read(file),
      )(
        window, document, fetch, Events, { setInterval: vi.fn() },
        TerminalMock, { FitAddon: FitMock }, WebSocketMock, ResizeObserverMock, window.location,
      )
    }

    await vi.waitFor(() => expect(document.querySelectorAll('.card-main')).toHaveLength(2))
    const cards = [...document.querySelectorAll<HTMLButtonElement>('.card-main')]
    const press = (target: HTMLElement, key: string, init: IKeyboardEventInit = {}) => {
      const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      target.dispatchEvent(event)
      return event
    }

    cards[0]!.focus()
    const nextKeys = { altKey: true, shiftKey: true }

    for (const tagName of ['input', 'textarea']) {
      const editable = document.createElement(tagName)
      document.body.appendChild(editable)
      editable.focus()
      const event = press(editable, 'ArrowRight', nextKeys)
      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(editable)
      editable.remove()
    }

    cards[0]!.focus()
    const alreadyHandled = new window.KeyboardEvent('keydown', {
      key: 'ArrowRight', ...nextKeys, bubbles: true, cancelable: true,
    })
    alreadyHandled.preventDefault()
    cards[0]!.dispatchEvent(alreadyHandled)
    expect(document.activeElement).toBe(cards[0])

    const repeated = press(cards[0]!, 'ArrowRight', { ...nextKeys, repeat: true })
    expect(repeated.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cards[0])
    const firstMove = press(cards[0]!, 'ArrowRight', nextKeys)
    expect(firstMove.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cards[1])
    const previousMove = press(cards[1]!, 'ArrowLeft', nextKeys)
    expect(previousMove.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cards[0])
    const secondMove = press(cards[0]!, 'ArrowRight', nextKeys)
    expect(secondMove.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(cards[1])

    const enter = press(cards[1]!, 'Enter')
    expect(enter.defaultPrevented).toBe(false)
    expect(sockets).toHaveLength(0)
    // happy-dom does not synthesize a button's native Enter activation; it has been left untouched above.
    cards[1]!.click()
    expect(sockets).toHaveLength(1)
    expect(sockets[0]!.url).toBe('ws://localhost/term?id=a2')
    expect(document.querySelectorAll('.card')[1]!.getAttribute('aria-selected')).toBe('true')

    const socket = sockets[0]!
    socket.readyState = WebSocketMock.OPEN
    socket.onopen!()
    const terminalInput = terminalInputs[0]!
    expect(document.activeElement).toBe(terminalInput)

    const received: Array<{ key: string; altKey: boolean; ctrlKey: boolean; shiftKey: boolean }> = []
    terminalInput.addEventListener('keydown', event => {
      const keyEvent = event as KeyboardEvent
      received.push({ key: keyEvent.key, altKey: keyEvent.altKey, ctrlKey: keyEvent.ctrlKey, shiftKey: keyEvent.shiftKey })
    })
    const altArrow = press(terminalInput, 'ArrowLeft', nextKeys)
    const ctrlC = press(terminalInput, 'c', { ctrlKey: true })
    const tab = press(terminalInput, 'Tab')
    const terminalEnter = press(terminalInput, 'Enter')
    const now = vi.spyOn(window.performance, 'now')
    now.mockReturnValue(1000)
    const firstEscape = press(terminalInput, 'Escape')
    now.mockReturnValue(1501)
    const slowEscape = press(terminalInput, 'Escape')
    now.mockReturnValue(1600)
    const secondEscape = press(terminalInput, 'Escape')
    now.mockRestore()

    expect([altArrow, ctrlC, tab, terminalEnter, firstEscape, slowEscape].map(event => event.defaultPrevented)).toEqual([false, false, false, false, false, false])
    expect(received).toEqual([
      { key: 'ArrowLeft', altKey: true, ctrlKey: false, shiftKey: true },
      { key: 'c', altKey: false, ctrlKey: true, shiftKey: false },
      { key: 'Tab', altKey: false, ctrlKey: false, shiftKey: false },
      { key: 'Enter', altKey: false, ctrlKey: false, shiftKey: false },
      { key: 'Escape', altKey: false, ctrlKey: false, shiftKey: false },
      { key: 'Escape', altKey: false, ctrlKey: false, shiftKey: false },
    ])
    expect(secondEscape.defaultPrevented).toBe(true)
    const returnCard = document.querySelectorAll<HTMLButtonElement>('.card-main')[1]!
    expect(document.activeElement).toBe(returnCard)
    const reopen = press(returnCard, 'Enter')
    expect(reopen.defaultPrevented).toBe(false)
    expect(sockets).toHaveLength(1)
    expect(document.activeElement).toBe(returnCard)
    returnCard.click()
    expect(sockets).toHaveLength(1)
    expect(document.activeElement).toBe(terminalInput)

    const returnWrapper = returnCard.closest('.card') as HTMLElement
    returnWrapper.focus()
    const repeatedWrapperEnter = press(returnWrapper, 'Enter', { repeat: true })
    expect(repeatedWrapperEnter.defaultPrevented).toBe(true)
    expect(sockets).toHaveLength(1)
    expect(document.activeElement).toBe(returnWrapper)
    const wrapperEnter = press(returnWrapper, 'Enter')
    expect(wrapperEnter.defaultPrevented).toBe(true)
    expect(sockets).toHaveLength(1)
    expect(document.activeElement).toBe(terminalInput)

    document.querySelector<HTMLButtonElement>('#about-btn')!.click()
    const shortcuts = document.querySelector('#about-list')!.textContent!
    expect(shortcuts).toContain('Vorheriger/nächster Agent')
    expect(shortcuts).toContain('Fokussierten Agenten öffnen')
    expect(shortcuts).toContain('Focus agent card; first Esc is sent')
    expect(shortcuts).not.toContain('web.shortcutExitTerminal')
    expect(shortcuts).toContain('Alt + Shift + ← / →')
    expect(shortcuts).toContain('Esc, Esc (≤ 500 ms)')

    const aboutClose = document.querySelector<HTMLButtonElement>('#about-close')!
    aboutClose.focus()
    const dialogArrow = press(aboutClose, 'ArrowRight', nextKeys)
    expect(dialogArrow.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(aboutClose)
    aboutClose.click()

    const aboutButton = document.querySelector<HTMLButtonElement>('#about-btn')!
    aboutButton.focus()
    for (const button of document.querySelectorAll<HTMLButtonElement>('.card-main')) button.disabled = true
    const noCardMove = press(aboutButton, 'ArrowRight', nextKeys)
    expect(noCardMove.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(aboutButton)
  } finally {
    window.close()
  }
})
