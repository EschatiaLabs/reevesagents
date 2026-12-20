import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLButtonElement } from 'happy-dom'
import { expect, it, vi } from 'vitest'
import { localeCatalog } from '../../src/i18n/catalog.js'

it('translates doctor statuses while retaining the raw values used for status colors', async () => {
  const window = new Window({ url: 'http://localhost' })
  const read = (file: string) => readFileSync(join(process.cwd(), 'src/surfaces/webui/client', file), 'utf8')
  try {
    const { document } = window
    document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
      .replace(/<script[^>]*><\/script>/g, '')
    window.localStorage.setItem('reeves.welcomed', '1')
    const response = (data: unknown) => ({ ok: true, text: async () => JSON.stringify(data) })
    const fetch = vi.fn(async (url: string) => {
      if (url === '/api/state') return response({
        providers: [],
        language: { current: 'tr', translations: localeCatalog('tr') },
      })
      if (url === '/api/doctor') return response({
        checks: ['ok', 'warn', 'fail', 'unknown'].map(status => ({ name: status, status, detail: '' })),
      })
      return response(null)
    })
    class Events {}
    for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
      new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
        window, document, fetch, Events, { setInterval: vi.fn() },
      )
    }
    await vi.waitFor(() => expect(document.documentElement.lang).toBe('tr'))
    document.querySelector<HTMLButtonElement>('#doctor-btn')!.click()
    await vi.waitFor(() => expect(document.querySelectorAll('.doctor-check')).toHaveLength(4))
    expect([...document.querySelectorAll('.doctor-check-status')].map(cell => cell.textContent)).toEqual([
      'tamam', 'uyarı', 'başarısız', 'unknown',
    ])
    expect([...document.querySelectorAll('.doctor-check')].map(row => row.getAttribute('data-status'))).toEqual([
      'ok', 'warn', 'fail', 'unknown',
    ])
  } finally {
    await window.happyDOM.close()
  }
})
