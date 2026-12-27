import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Window, type HTMLButtonElement, type HTMLDialogElement, type HTMLInputElement } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { writeAgent, writeRun } from '../../src/core/runs.js'
import { startWebServer, type WebServerHandle } from '../../src/surfaces/webui/server.js'
import type { AgentRecord, RunRecord } from '../../src/core/types.js'

const root = join(process.cwd(), 'src/surfaces/webui/client')
const read = (file: string) => readFileSync(join(root, file), 'utf8')
const nativeFetch = globalThis.fetch

let tmpDir: string
let handle: WebServerHandle | undefined

function seedLiveRun(runId = 'pr'): void {
  const run: RunRecord = {
    id: runId,
    name: 'demo-run',
    status: 'running',
    tmux_session: 'reeves-demo',
    reeves_window_id: '@0',
    reeves_pane_id: '%0',
    root_agent_id: `${runId}-root`,
    working_dir: tmpDir,
    preset_name: null,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
  const agent: AgentRecord = {
    id: `${runId}-root`,
    run_id: runId,
    nickname: 'lead',
    provider: 'cc',
    model: 'claude-3-5-sonnet',
    role: 'root',
    working_dir: tmpDir,
    task: 'lead task',
    task_status: 'working',
    task_note: '',
    tmux_session: 'reeves-demo',
    tmux_window_id: '@1',
    tmux_pane_id: '%1',
    rc_enabled: false,
    permissions: 'ask',
    inbox: [],
    last_seen: 1000,
    started_at: '2026-01-01T00:00:00.000Z',
    ended_at: null,
  }
  writeRun(run)
  writeAgent(agent)
}

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'reeves-presets-dom-'))
  process.env.REEVES_REGISTRY = tmpDir
})

afterEach(async () => {
  if (handle) await handle.close()
  handle = undefined
  delete process.env.REEVES_REGISTRY
  rmSync(tmpDir, { recursive: true, force: true })
})

describe('web UI preset description save flow', () => {
  it('saves non-empty and empty descriptions and shows saved descriptions when listed again', async () => {
    seedLiveRun('pr')
    handle = await startWebServer({ open: false })
    const base = `http://127.0.0.1:${handle.port}`
    const window = new Window({ url: base })
    try {
      const { document } = window
      document.body.innerHTML = read('index.html').split('<body>')[1]!.split('</body>')[0]!
        .replace(/<script[^>]*><\/script>/g, '')
      window.localStorage.setItem('reeves.welcomed', '1')

      class Events {}
      const posts: Array<Record<string, unknown>> = []
      const fetch = vi.fn(async (url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }): Promise<{ ok: boolean; status?: number; text: () => Promise<string> }> => {
        if (!url.startsWith('/api/')) return { ok: true, text: async () => '{}' }
        if (url === '/api/presets/save' && init?.method === 'POST') {
          posts.push(JSON.parse(init.body || '{}') as Record<string, unknown>)
        }
        const res = await nativeFetch(base + url, {
          method: init?.method,
          headers: { ...init?.headers, origin: base },
          body: init?.body,
        })
        const bodyText = await res.text()
        return { ok: res.ok, status: res.status, text: async () => bodyText }
      })

      for (const file of ['tick-line.js', 'insights-core.js', 'plan-controller.js', 'plan-error.js', 'app.js']) {
        new Function('window', 'document', 'fetch', 'EventSource', 'globalThis', read(file))(
          window, document, fetch, Events, { setInterval: vi.fn() },
        )
      }

      // Wait for initial /api/state to populate runs so preferredRunId() resolves 'pr'.
      await vi.waitFor(() => expect(document.querySelector('.run-name')?.textContent).toBe('demo-run'))

      const openBtn = document.querySelector<HTMLButtonElement>('#presets-btn')!
      const dialog = document.querySelector<HTMLDialogElement>('#presets-dialog')!
      const nameInput = document.querySelector<HTMLInputElement>('#preset-name-input')!
      const descInput = document.querySelector<HTMLInputElement>('#preset-description-input')!
      const saveBtn = document.querySelector<HTMLButtonElement>('#preset-save')!
      const list = document.querySelector('#presets-list')!

      expect(descInput).not.toBeNull()

      openBtn.click()
      await vi.waitFor(() => expect(list.textContent).not.toBe('Loading...'))

      // Save with a non-empty description.
      nameInput.value = 'described-team'
      descInput.value = '  handles release triage  '
      saveBtn.click()
      await vi.waitFor(() => expect(posts).toHaveLength(1))
      expect(posts[0]).toEqual({ run_id: 'pr', name: 'described-team', description: 'handles release triage' })
      await vi.waitFor(() => expect(list.textContent).toContain('handles release triage'))
      expect(nameInput.value).toBe('')
      expect(descInput.value).toBe('')

      // Save with an empty/whitespace-only description.
      nameInput.value = 'plain-team'
      descInput.value = '   '
      saveBtn.click()
      await vi.waitFor(() => expect(posts).toHaveLength(2))
      expect(posts[1]).toEqual({ run_id: 'pr', name: 'plain-team', description: '' })
      await vi.waitFor(() => expect(list.textContent).toContain('plain-team'))

      const rows = [...list.querySelectorAll('.mcp-host-row')]
      const describedRow = rows.find(row => row.textContent?.includes('described-team'))
      const plainRow = rows.find(row => row.textContent?.includes('plain-team'))
      expect(describedRow?.querySelector('.mcp-host-meta')?.textContent).toBe('handles release triage')
      expect(plainRow?.querySelector('.mcp-host-meta')).toBeNull()

      // Close and reopen to confirm the saved description persists when listed again.
      dialog.close()
      openBtn.click()
      await vi.waitFor(() => expect(list.textContent).toContain('described-team'))
      expect(list.textContent).toContain('handles release triage')
      expect(descInput.value).toBe('')
    } finally {
      window.close()
    }
  })
})
