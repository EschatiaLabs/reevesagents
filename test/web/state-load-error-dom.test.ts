// The first `/api/state` request fails: the sidebar says so in the configured language and shows the error detail as it is.
// Driven through the real `app.js` and `index.html` in happy-dom.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window } from 'happy-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localeCatalog, translate } from '../../src/i18n/catalog.js'
import { LANGUAGE_OPTIONS, type LanguageCode } from '../../src/i18n/languages.js'

const read = (file: string) => readFileSync(join(process.cwd(), 'src/surfaces/webui/client', file), 'utf8')
const reply = (data: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, text: async () => JSON.stringify(data) })
const languagePayload = (current: LanguageCode) => ({
  current, languages: LANGUAGE_OPTIONS, translations: localeCatalog(current),
})

let window: Window | null = null

afterEach(async () => {
  await window?.happyDOM.close()
  window = null
})

function openPage(respond: (_url: string) => unknown) {
  window = new Window({ url: 'http://localhost' })
  const { document } = window
  document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
    .replace(/<script[^>]*><\/script>/g, '')
  window.localStorage.setItem('reeves.welcomed', '1')
  const streams: Array<{ onopen?: () => void }> = []
  class Events {
    onopen?: () => void
    constructor() { streams.push(this) }
  }
  const fetch = vi.fn(async (url: string) => respond(url) ?? reply(null))
  for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
    new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
      window, document, fetch, Events, { setInterval: vi.fn() },
    )
  }
  const message = () => document.querySelector('#sidebar-empty .empty-body')!.textContent
  return { document, message, streams }
}

describe('failed initial state request', () => {
  it.each(LANGUAGE_OPTIONS.map(option => option.code))('localizes the prefix in %s and keeps the detail verbatim', async language => {
    // "Cancel" is a catalog phrase and `$&` is a replacement pattern: either would change if the detail were processed.
    const detail = 'Cancel'
    const special = '$& {{message}} <b>EACCES</b>'
    for (const error of [detail, special]) {
      const page = openPage(url => {
        if (url === '/api/state') return reply({ error }, false)
        if (url === '/api/language') return reply(languagePayload(language))
        return undefined
      })
      const prefix = translate(language, 'web.stateLoadErrorPrefix')
      await vi.waitFor(() => expect(page.message()).toBe(`${prefix}${error}`))
      if (language === 'en') expect(prefix).toBe('Could not load state: ')
      else expect(page.message()).not.toContain('Could not load state')
      expect(page.document.querySelector<any>('#sidebar-empty')!.hidden).toBe(false)
      await window!.happyDOM.close()
    }
  })

  it('falls back to the English prefix when the language cannot be read either', async () => {
    const page = openPage(() => { throw new Error('fetch failed') })
    await vi.waitFor(() => expect(page.message()).toBe('Could not load state: fetch failed'))
  })

  it('does not cover a state that arrived while the language was being read', async () => {
    let stateRequests = 0
    let answerLanguage!: (_value: unknown) => void
    const page = openPage(url => {
      if (url === '/api/state') {
        stateRequests += 1
        return stateRequests === 1
          ? reply({ error: 'busy' }, false)
          : reply({ runs: [], history: [], language: languagePayload('tr') })
      }
      if (url === '/api/language') return new Promise(resolve => { answerLanguage = resolve })
      return undefined
    })
    await vi.waitFor(() => expect(answerLanguage).toBeTypeOf('function'))

    page.streams[0]!.onopen!()
    await vi.waitFor(() => expect(page.message()).toBe(translate('tr', 'web.noAgentsBody')))
    answerLanguage(reply(languagePayload('tr')))
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(page.message()).toBe(translate('tr', 'web.noAgentsBody'))
  })
})
