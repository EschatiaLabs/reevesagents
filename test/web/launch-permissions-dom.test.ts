import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Window, type HTMLButtonElement, type HTMLDialogElement, type HTMLSelectElement } from 'happy-dom'
import { expect, it, vi } from 'vitest'

const read = (file: string) => readFileSync(join(process.cwd(), 'src/surfaces/webui/client', file), 'utf8')

it('uses the saved default on each launch and leaves an open form under user control', async () => {
  const window = new Window({ url: 'http://localhost' })
  try {
    const { document } = window
    document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
      .replace(/<script[^>]*><\/script>/g, '')
    window.localStorage.setItem('reeves.welcomed', '1')
    const state = {
      providers: [{ id: 'codex', name: 'Codex', available: true, models: [''] }],
      runs: [{ id: 'r1', name: 'Run', status: 'running', terminals: [], incidents: [] }],
      default_permissions: 'skip',
    }
    let stream: { onmessage?: (_e: { data: string }) => void } | undefined
    class Events {
      onmessage?: (_e: { data: string }) => void
      constructor() { stream = this }
    }
    const frame = (value: string) => stream?.onmessage?.({ data: JSON.stringify({ default_permissions: value }) })
    const launches: unknown[] = []
    const fetch = async (url: string, init?: { body?: string }) => {
      if (url === '/api/terminals') launches.push(JSON.parse(init!.body!))
      return { ok: true, text: async () => JSON.stringify(url === '/api/state' ? state : null) }
    }
    for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
      new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
        window, document, fetch, Events, { setInterval: vi.fn() },
      )
    }
    const click = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!.click()
    const dialog = document.querySelector<HTMLDialogElement>('#new-dialog')!
    const mode = document.querySelector<HTMLSelectElement>('#f-permissions')!
    await vi.waitFor(() => expect(document.querySelector('[data-provider="codex"]')).not.toBeNull())
    click('#new-run-btn')
    expect(mode.value).toBe('skip')
    expect(document.querySelector('[data-permission="skip"]')!.getAttribute('aria-checked')).toBe('true')
    click('[data-permission="ask"]')
    frame('ask')
    frame('skip')
    expect(mode.value).toBe('ask')
    click('#new-submit')
    await vi.waitFor(() => expect(dialog.open).toBe(false))
    expect(launches).toMatchObject([{ permissions: 'ask' }])

    click('#new-agent-btn')
    expect(mode.value).toBe('skip')
    click('#new-submit')
    await vi.waitFor(() => expect(dialog.open).toBe(false))
    expect(launches[1]).toMatchObject({ run_id: 'r1', permissions: 'skip' })

    click('#new-agent-btn')
    frame('ask')
    expect(mode.value).toBe('skip')
    dialog.close()
    click('#new-agent-btn')
    expect(mode.value).toBe('ask')
    dialog.close()
    frame('skip')
    click('#new-run-btn')
    expect(mode.value).toBe('skip')
    dialog.close()
    frame('unknown')
    click('#new-run-btn')
    expect(mode.value).toBe('ask')
  } finally {
    await window.happyDOM.close()
  }
})
