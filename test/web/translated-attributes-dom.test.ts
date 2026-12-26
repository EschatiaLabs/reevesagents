import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLSelectElement } from 'happy-dom'
import { expect, it, vi } from 'vitest'
import { localeCatalog } from '../../src/i18n/catalog.js'
import { LANGUAGE_OPTIONS } from '../../src/i18n/languages.js'

const root = join(process.cwd(), 'src/surfaces/webui/client')
const read = (file: string) => readFileSync(join(root, file), 'utf8')

it('updates accessible names, the connection title and the preset hint on language changes', async () => {
  const window = new Window({ url: 'http://localhost' })
  try {
    const { document } = window
    document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
      .replace(/<script[^>]*><\/script>/g, '')
    window.localStorage.setItem('reeves.welcomed', '1')

    let current: 'en' | 'de' | 'tr' = 'en'
    const language = () => ({ current, languages: LANGUAGE_OPTIONS, translations: localeCatalog(current) })
    const response = (data: unknown) => ({ ok: true, text: async () => JSON.stringify(data) })
    const fetch = vi.fn(async (url: string, init?: { body?: string }) => {
      if (url === '/api/state') return response({ providers: [], runs: [], language: language() })
      if (url === '/api/language') {
        current = JSON.parse(init!.body!).language
        return response(language())
      }
      return response(null)
    })

    class Events {}
    for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
      new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
        window, document, fetch, Events, { setInterval: vi.fn() },
      )
    }

    const picker = document.querySelector<HTMLSelectElement>('#language-select')!
    await vi.waitFor(() => expect(picker.value).toBe('en'))
    expect(document.querySelector('.sidebar')?.getAttribute('aria-label')).toBe('Agents')
    picker.value = 'de'
    picker.dispatchEvent(new window.Event('change'))
    await vi.waitFor(() => expect(document.documentElement.lang).toBe('de'))

    const expected = {
      '.sidebar': 'Agenten',
      '.create-switch': 'Art der Erstellung',
      '#provider-grid': 'Anbieter',
      '#permission-grid': 'Berechtigungsmodus',
      '#mcp-host-list': 'MCP-Host-CLIs',
      '#doctor-list': 'Systemprüfungen',
      '#about-list': 'Über',
      '.plan-filters': 'Planfilter',
      '#plan-list': 'Aufgaben',
      '#logs-filter-run': 'Nach Lauf filtern',
      '#logs-filter-kind': 'Nach Art filtern',
      '#logs-filter-severity': 'Nach Schweregrad filtern',
      '#logs-list': 'Benachrichtigungen',
      '#config-list': 'Globale Einstellungen',
      '#presets-list': 'Gespeicherte Vorlagen',
    }
    for (const [selector, label] of Object.entries(expected)) {
      expect(document.querySelector(selector)?.getAttribute('aria-label'), selector).toBe(label)
    }
    expect(document.querySelector('#conn')?.getAttribute('title')).toBe('Live-Aktualisierungen')
    expect(document.querySelector('#preset-name-input')?.getAttribute('placeholder')).toBe('Name der Vorlage')
    expect(document.querySelector('#preset-description-input')?.getAttribute('aria-label')).toBe('Vorlagenbeschreibung')
    expect(document.querySelector('#preset-description-input')?.getAttribute('placeholder')).toBe('Beschreibung (optional)')

    picker.value = 'tr'
    picker.dispatchEvent(new window.Event('change'))
    await vi.waitFor(() => expect(document.documentElement.lang).toBe('tr'))
    expect(document.querySelector('#logs-panel .logs-filter span')?.textContent).toBe('Run filtresi')
    expect(document.querySelector('#logs-filter-run')?.getAttribute('aria-label')).toBe('Run filtresi')
    expect(document.querySelector('#logs-panel .logs-kind span')?.textContent).toBe('Tür')
    expect(document.querySelector('#logs-filter-kind option')?.textContent).toBe('Tüm türler')
    expect(document.querySelector('#logs-panel .logs-severity span')?.textContent).toBe('Önem derecesi')
    expect(document.querySelector('#logs-filter-severity option')?.textContent).toBe('Tüm önem dereceleri')

    picker.value = 'en'
    picker.dispatchEvent(new window.Event('change'))
    await vi.waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(document.querySelector('#logs-filter-run')?.getAttribute('aria-label')).toBe('filter by run')
    expect(document.querySelector('#conn')?.getAttribute('title')).toBe('live update stream')
    expect(document.querySelector('#preset-name-input')?.getAttribute('placeholder')).toBe('preset name')
    expect(document.querySelector('#preset-description-input')?.getAttribute('aria-label')).toBe('preset description')
    expect(document.querySelector('#preset-description-input')?.getAttribute('placeholder')).toBe('description (optional)')
  } finally {
    window.close()
  }
})
