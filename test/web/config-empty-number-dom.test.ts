import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLButtonElement, type HTMLElement, type HTMLInputElement } from 'happy-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { loadConfig } from '../../src/core/config.js'
import { startWebServer, type WebServerHandle } from '../../src/surfaces/webui/server.js'

const root = join(process.cwd(), 'src/surfaces/webui/client')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const nativeFetch = globalThis.fetch

let handle: WebServerHandle | undefined

afterEach(async () => {
  if (handle) await handle.close()
  handle = undefined
})

it('rejects an empty number field instead of saving it as zero', async () => {
  handle = await startWebServer({ open: false })
  const base = `http://127.0.0.1:${handle.port}`
  const window = new Window({ url: base })
  try {
    const { document } = window
    document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
      .replace(/<script[^>]*><\/script>/g, '')
    window.localStorage.setItem('reeves.welcomed', '1')

    class Events {}
    const response = (data: unknown) => ({ ok: true, text: async () => JSON.stringify(data) })
    const posts: Array<Record<string, unknown>> = []
    const fetch = vi.fn(async (url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) => {
      if (url === '/api/state') return response({ providers: [], runs: [] })
      if (!url.startsWith('/api/')) return response(null)
      if (url === '/api/config' && init?.method === 'POST') {
        posts.push(JSON.parse(init.body || '{}') as Record<string, unknown>)
      }
      const res = await nativeFetch(base + url, {
        method: init?.method,
        headers: {
          ...init?.headers,
          origin: base,
        },
        body: init?.body,
      })
      const text = await res.text()
      return { ok: res.ok, status: res.status, text: async () => text }
    })

    for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
      new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
        window, document, fetch, Events, { setInterval: vi.fn() },
      )
    }

    document.querySelector<HTMLButtonElement>('#config-btn')!.click()
    await vi.waitFor(() => expect(document.querySelector('[data-key="ready_delay_ms"]')).not.toBeNull())
    const input = document.querySelector<HTMLInputElement>('[data-key="ready_delay_ms"]')!
    expect(input.value).toBe('5000')
    input.value = ''

    document.querySelector<HTMLButtonElement>('#config-save')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]!.ready_delay_ms).toBe('')
    expect(typeof posts[0]!.max_agents).toBe('number')

    const error = document.querySelector<HTMLElement>('#config-error')!
    await vi.waitFor(() => expect(error.hidden).toBe(false))
    expect(error.textContent).toBe('ready delay (ms) must be zero or a positive integer')
    expect(loadConfig().global.ready_delay_ms).toBe(5000)

    input.value = '750'
    document.querySelector<HTMLButtonElement>('#config-save')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]!.ready_delay_ms).toBe(750)
    await vi.waitFor(() => expect(loadConfig().global.ready_delay_ms).toBe(750))
    expect(error.hidden).toBe(true)
  } finally {
    window.close()
  }
})