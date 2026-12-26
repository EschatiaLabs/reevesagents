import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLButtonElement, type HTMLElement, type HTMLTextAreaElement, type IKeyboardEventInit, type KeyboardEvent } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { localeCatalog } from '../../src/i18n/catalog.js'

const root = join(process.cwd(), 'src/surfaces/webui/client')
const read = (file: string) => readFileSync(join(root, file), 'utf8')

let window: Window
let terminalInputs: HTMLTextAreaElement[] = []
let sockets: WebSocketMock[] = []
let stream: { onmessage: ((_event: { data: string }) => void) | null } | null = null

class TerminalMock {
  options = {}
  cols = 80
  rows = 24
  loadAddon = vi.fn()
  write = vi.fn()
  dispose = vi.fn()
  onData = vi.fn()

  open(host: HTMLElement) {
    const input = window.document.createElement('textarea')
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

const response = (data: unknown) => ({ ok: true, text: async () => JSON.stringify(data) })
const agent = (id: string, nickname: string, canAttach = true) => ({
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
  canAttach,
  canKill: false,
  canDelete: false,
  disabledReason: canAttach ? null : 'agent has ended',
  monogram: nickname[0]!.toUpperCase(),
  color: '#888',
  task: '',
})

function makeState() {
  return {
    providers: [],
    language: { current: 'de', translations: localeCatalog('de') },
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
}

let state: ReturnType<typeof makeState>

const $ = <T = HTMLElement,>(selector: string) => window.document.querySelector(selector) as T
const cards = () => [...window.document.querySelectorAll<HTMLButtonElement>('.card-main')]
const nextKeys = { altKey: true, shiftKey: true }

function press(target: HTMLElement, key: string, init: IKeyboardEventInit = {}) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

function attach(index = 0) {
  cards()[index]!.click()
  const socket = sockets.at(-1)!
  socket.readyState = WebSocketMock.OPEN
  socket.onopen!()
  return { input: terminalInputs.at(-1)!, socket }
}

function renderStateUpdate() {
  state.runs[0]!.terminals[0]!.task += '.'
  stream!.onmessage!({ data: JSON.stringify(state) })
}

beforeEach(async () => {
  window = new Window({ url: 'http://localhost' })
  const { document } = window
  document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
    .replace(/<script[^>]*><\/script>/g, '')
  window.localStorage.setItem('reeves.welcomed', '1')
  terminalInputs = []
  sockets = []
  stream = null
  state = makeState()

  class Events {
    onmessage: ((_event: { data: string }) => void) | null = null
    constructor() { stream = this }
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
  await vi.waitFor(() => expect(cards()).toHaveLength(2))
})

afterEach(async () => {
  await window.happyDOM.close()
  vi.restoreAllMocks()
})

describe('agent shortcut focus regressions', () => {
  it.each(['card-main', 'card'])('keeps the focused %s across an SSE sidebar render', async targetClass => {
    const target = targetClass === 'card-main' ? cards()[1]! : cards()[1]!.closest('.card') as HTMLElement
    target.focus()
    const previousButton = cards()[1]!

    renderStateUpdate()

    await vi.waitFor(() => expect(cards()[1]).not.toBe(previousButton))
    const expected = targetClass === 'card-main' ? cards()[1]! : cards()[1]!.closest('.card')
    expect(window.document.activeElement).toBe(expected)
    const moved = press(expected as HTMLElement, 'ArrowRight', nextKeys)
    expect(moved.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('keeps focus on a card action button across SSE renders without switching action kinds', async () => {
    state.runs[0]!.terminals[1]!.canKill = true
    renderStateUpdate()

    const stopButton = cards()[1]!.closest('.card')!.querySelector<HTMLButtonElement>('.card-agent-action[data-kind="stop"]')!
    stopButton.focus()

    renderStateUpdate()

    const rebuiltStop = cards()[1]!.closest('.card')!.querySelector<HTMLButtonElement>('.card-agent-action[data-kind="stop"]')!
    expect(rebuiltStop).not.toBe(stopButton)
    expect(window.document.activeElement).toBe(rebuiltStop)

    state.runs[0]!.terminals[1]!.status = 'ended'
    state.runs[0]!.terminals[1]!.canAttach = false
    state.runs[0]!.terminals[1]!.canKill = false
    state.runs[0]!.terminals[1]!.canDelete = true
    renderStateUpdate()

    const card = cards()[1]!.closest('.card')
    const deleteButton = card!.querySelector<HTMLButtonElement>('.card-agent-action[data-kind="delete"]')!
    expect(deleteButton).not.toBeNull()
    expect(window.document.activeElement).toBe(card)
  })

  it('lets an element-level bubble handler prevent navigation', () => {
    cards()[0]!.focus()
    cards()[0]!.addEventListener('keydown', event => event.preventDefault())

    const event = press(cards()[0]!, 'ArrowRight', nextKeys)

    expect(event.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('resets a pending terminal Escape when focus leaves and returns', () => {
    const { input } = attach()
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    press(input, 'Escape')

    $<HTMLButtonElement>('#about-btn').focus()
    input.focus()
    clock.mockReturnValue(1200)
    const second = press(input, 'Escape')

    expect(second.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(input)
  })

  it('does not carry a pending Escape into another agent session', () => {
    const first = attach()
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    press(first.input, 'Escape')

    clock.mockReturnValue(1100)
    const second = attach(1)
    clock.mockReturnValue(1200)
    const escape = press(second.input, 'Escape')

    expect(escape.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(second.input)
  })
})

describe('agent card navigation', () => {
  it('wraps from first to last and last to first', () => {
    cards()[0]!.focus()
    press(cards()[0]!, 'ArrowLeft', nextKeys)
    expect(window.document.activeElement).toBe(cards()[1])

    press(cards()[1]!, 'ArrowRight', nextKeys)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('supports vertical arrows in the direction of the sidebar', () => {
    cards()[0]!.focus()
    const down = press(cards()[0]!, 'ArrowDown', nextKeys)
    expect(down.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe(cards()[1])

    const up = press(cards()[1]!, 'ArrowUp', nextKeys)
    expect(up.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('starts from the first or last card when no agent is selected', () => {
    const about = $<HTMLButtonElement>('#about-btn')
    about.focus()
    press(about, 'ArrowRight', nextKeys)
    expect(window.document.activeElement).toBe(cards()[0])

    about.focus()
    press(about, 'ArrowLeft', nextKeys)
    expect(window.document.activeElement).toBe(cards()[1])
  })

  it('starts after the attached agent when navigation begins outside the cards', () => {
    attach()
    const about = $<HTMLButtonElement>('#about-btn')
    about.focus()

    press(about, 'ArrowRight', nextKeys)

    expect(window.document.activeElement).toBe(cards()[1])
  })

  it('skips disabled cards in both directions', () => {
    state.runs[0]!.terminals.splice(1, 0, agent('disabled', 'unavailable', false))
    renderStateUpdate()
    expect(cards()).toHaveLength(3)
    expect(cards()[1]!.disabled).toBe(true)

    cards()[0]!.focus()
    press(cards()[0]!, 'ArrowRight', nextKeys)
    expect(window.document.activeElement).toBe(cards()[2])

    press(cards()[2]!, 'ArrowLeft', nextKeys)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('leaves inputs, textareas, selects, and contenteditable regions alone', () => {
    const editables: HTMLElement[] = [
      window.document.createElement('input'),
      window.document.createElement('textarea'),
      $<HTMLElement>('#language-select'),
    ]
    const richText = window.document.createElement('div')
    richText.contentEditable = 'true'
    richText.tabIndex = 0
    editables.push(richText)
    for (const editable of editables) window.document.body.appendChild(editable)

    for (const editable of editables) {
      editable.focus()
      const event = press(editable, 'ArrowRight', nextKeys)
      expect(event.defaultPrevented).toBe(false)
      expect(window.document.activeElement).toBe(editable)
    }
  })

  it('yields to IME composition for navigation and wrapper activation', () => {
    cards()[0]!.focus()
    const moving = press(cards()[0]!, 'ArrowRight', { ...nextKeys, isComposing: true })
    expect(moving.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(cards()[0])

    const wrapper = cards()[0]!.closest('.card') as HTMLElement
    wrapper.focus()
    const activating = press(wrapper, 'Enter', { isComposing: true })
    expect(activating.defaultPrevented).toBe(false)
    expect(sockets).toHaveLength(0)
  })

  it('does not repeat navigation while an arrow is held', () => {
    cards()[0]!.focus()
    const event = press(cards()[0]!, 'ArrowRight', { ...nextKeys, repeat: true })
    expect(event.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe(cards()[0])
  })

  it('does not hijack an arrow chord when no agents can be opened', () => {
    for (const button of cards()) button.disabled = true
    const about = $<HTMLButtonElement>('#about-btn')
    about.focus()

    const event = press(about, 'ArrowRight', nextKeys)

    expect(event.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(about)
  })

  it('does not navigate behind an open dialog', () => {
    $<HTMLButtonElement>('#about-btn').click()
    const close = $<HTMLButtonElement>('#about-close')
    close.focus()

    const event = press(close, 'ArrowRight', nextKeys)

    expect(event.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(close)
  })
})

describe('agent activation', () => {
  it('leaves native button Enter activation untouched', () => {
    cards()[1]!.focus()
    const enter = press(cards()[1]!, 'Enter')

    expect(enter.defaultPrevented).toBe(false)
    expect(sockets).toHaveLength(0)
    // happy-dom does not synthesize a button's native Enter click.
    cards()[1]!.click()
    expect(sockets).toHaveLength(1)
    expect(sockets[0]!.url).toBe('ws://localhost/term?id=a2')
    expect(window.document.querySelectorAll('.card')[1]!.getAttribute('aria-selected')).toBe('true')
  })

  it('activates a focused wrapper once and ignores held Enter', () => {
    const wrapper = cards()[1]!.closest('.card') as HTMLElement
    wrapper.focus()
    const repeated = press(wrapper, 'Enter', { repeat: true })
    expect(repeated.defaultPrevented).toBe(true)
    expect(sockets).toHaveLength(0)

    const enter = press(wrapper, 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    expect(sockets).toHaveLength(1)
    expect(sockets[0]!.url).toBe('ws://localhost/term?id=a2')
    sockets[0]!.readyState = WebSocketMock.OPEN
    sockets[0]!.onopen!()
    expect(window.document.activeElement).toBe(terminalInputs[0])
  })
})

describe('terminal Escape handling', () => {
  it('passes terminal input through until the exit chord completes', () => {
    const { input } = attach()
    const received: string[] = []
    input.addEventListener('keydown', event => received.push((event as KeyboardEvent).key))

    const events = [
      press(input, 'ArrowLeft', nextKeys),
      press(input, 'c', { ctrlKey: true }),
      press(input, 'Tab'),
      press(input, 'Enter'),
      press(input, 'Escape'),
    ]

    expect(events.map(event => event.defaultPrevented)).toEqual([false, false, false, false, false])
    expect(received).toEqual(['ArrowLeft', 'c', 'Tab', 'Enter', 'Escape'])
    expect(window.document.activeElement).toBe(input)
  })

  it('consumes only the second Escape within 500 ms and returns to the attached card', () => {
    const { input } = attach(1)
    const received: string[] = []
    input.addEventListener('keydown', event => received.push((event as KeyboardEvent).key))
    const clock = vi.spyOn(window.performance, 'now')

    clock.mockReturnValue(1000)
    const first = press(input, 'Escape')
    clock.mockReturnValue(1501)
    const slow = press(input, 'Escape')
    clock.mockReturnValue(1600)
    const second = press(input, 'Escape')

    expect([first.defaultPrevented, slow.defaultPrevented, second.defaultPrevented]).toEqual([false, false, true])
    expect(received).toEqual(['Escape', 'Escape'])
    expect(window.document.activeElement).toBe(cards()[1])
  })

  it('requires two consecutive plain Escapes', () => {
    const { input } = attach()
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    press(input, 'Escape')
    clock.mockReturnValue(1100)
    press(input, 'a')
    clock.mockReturnValue(1200)

    const escape = press(input, 'Escape')

    expect(escape.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(input)
  })

  it('does not let a held Escape complete the chord', () => {
    const { input } = attach()
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    press(input, 'Escape')
    clock.mockReturnValue(1100)
    const repeated = press(input, 'Escape', { repeat: true })
    clock.mockReturnValue(1200)
    const next = press(input, 'Escape')

    expect(repeated.defaultPrevented).toBe(false)
    expect(next.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(input)
  })

  it('does not intercept terminal Escape while a dialog is open', () => {
    const { input } = attach()
    $<HTMLButtonElement>('#about-btn').click()
    input.focus()
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    const first = press(input, 'Escape')
    clock.mockReturnValue(1100)
    const second = press(input, 'Escape')

    expect(first.defaultPrevented).toBe(false)
    expect(second.defaultPrevented).toBe(false)
    expect(window.document.activeElement).toBe(input)
  })

  it('falls back to the stage when no enabled card can receive focus', () => {
    const { input } = attach()
    for (const button of cards()) button.disabled = true
    const clock = vi.spyOn(window.performance, 'now')
    clock.mockReturnValue(1000)
    press(input, 'Escape')
    clock.mockReturnValue(1100)

    const second = press(input, 'Escape')

    expect(second.defaultPrevented).toBe(true)
    expect(window.document.activeElement).toBe($('#stage'))
  })
})

describe('shortcut help', () => {
  it('lists localized shortcuts in a dedicated section with LTR keycaps', () => {
    $<HTMLButtonElement>('#about-btn').click()

    const section = $('.about-shortcuts')
    expect(section.tagName).toBe('SECTION')
    expect(section.getAttribute('aria-labelledby')).toBe('about-shortcuts-title')
    expect($('#about-shortcuts-title').textContent).toBe('Tastaturkürzel')
    expect(section.querySelectorAll('.about-shortcut-row')).toHaveLength(3)
    expect([...section.querySelectorAll('kbd')].map(key => ({
      direction: key.getAttribute('dir'),
      text: key.textContent,
    }))).toEqual([
      { direction: 'ltr', text: 'Alt + Shift + ↑ / ↓ / ← / →' },
      { direction: 'ltr', text: 'Enter' },
      { direction: 'ltr', text: 'Esc, Esc (≤ 500 ms)' },
    ])
    expect(section.textContent).toContain('Terminal verlassen und Agentenkarte fokussieren; erstes Esc geht an den Agenten')
    expect(section.querySelector('.about-row')).toBeNull()
    expect($('#about-list').textContent).toContain('Apache-2.0')
  })

  it('falls back to the complete English description when a locale entry is missing', () => {
    Reflect.deleteProperty(state.language.translations, 'web.shortcutExitTerminal')
    renderStateUpdate()
    $<HTMLButtonElement>('#about-btn').click()

    const shortcuts = $('.about-shortcuts').textContent
    expect(shortcuts).toContain('Exit the terminal and focus the agent card; the first Esc is sent to the agent')
    expect(shortcuts).not.toContain('web.shortcutExitTerminal')
  })
})
