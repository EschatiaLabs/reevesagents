import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'ink-testing-library'
import React from 'react'
import { Text } from 'ink'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { ErrorBoundary, LocalizedErrorBoundary } from '../../src/surfaces/tui/components/ErrorBoundary.js'
import { LanguageProvider } from '../../src/surfaces/tui/contexts/LanguageContext.js'
import { LANGUAGE_OPTIONS } from '../../src/i18n/languages.js'
import { translate } from '../../src/i18n/catalog.js'
import type { LanguageCode } from '../../src/i18n/languages.js'

function Boom({ message }: { message: string }): React.ReactNode {
  throw new Error(message)
}

function renderFallback(language?: LanguageCode, message = 'boom') {
  return render(
    <ErrorBoundary language={language}>
      <Boom message={message} />
    </ErrorBoundary>,
  )
}

let stderrWrites: string[] = []

beforeEach(() => {
  stderrWrites = []
  vi.spyOn(process.stderr, 'write').mockImplementation(((chunk: unknown) => {
    stderrWrites.push(String(chunk))
    return true
  }) as never)
  // React reports caught boundary errors on the console; the assertions are about the frame.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('renders the English fallback and logs the error when no language is set', () => {
    const { lastFrame, unmount } = renderFallback()

    const frame = lastFrame() ?? ''
    expect(frame).toContain('ERROR')
    expect(frame).toContain('press Ctrl-C to quit')
    expect(frame).toContain('boom')
    expect(stderrWrites).toContain('[ERROR] boom\n')
    unmount()
  })

  it('renders the fallback title and quit hint in every supported language', () => {
    for (const { code } of LANGUAGE_OPTIONS) {
      const { lastFrame, unmount } = renderFallback(code)
      const frame = lastFrame() ?? ''

      expect(frame, code).toContain(translate(code, 'errorBoundary.title'))
      expect(frame, code).toContain(translate(code, 'errorBoundary.quitHint'))
      unmount()
    }
  })

  it('shows the caught message verbatim and never phrase-translates it', () => {
    const { lastFrame, unmount } = renderFallback('tr', 'New Run')

    const frame = lastFrame() ?? ''
    expect(frame).toContain('New Run')
    expect(frame).not.toContain('Yeni run')
    unmount()
  })

  it('renders children while no error is thrown', () => {
    const { lastFrame, unmount } = render(
      <ErrorBoundary language="de">
        <Text>safe body</Text>
      </ErrorBoundary>,
    )

    const frame = lastFrame() ?? ''
    expect(frame).toContain('safe body')
    expect(frame).not.toContain('FEHLER')
    unmount()
  })

  it('follows the language saved in the TUI language context', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'reeves-error-boundary-'))
    const previousConfig = process.env.REEVES_CONFIG
    process.env.REEVES_CONFIG = join(tmp, 'config.json')
    writeFileSync(process.env.REEVES_CONFIG, JSON.stringify({ version: 2, global: { language: 'de' } }), 'utf8')
    try {
      const { lastFrame, unmount } = render(
        <LanguageProvider>
          <LocalizedErrorBoundary>
            <Boom message="boom" />
          </LocalizedErrorBoundary>
        </LanguageProvider>,
      )

      const frame = lastFrame() ?? ''
      expect(frame).toContain('FEHLER')
      expect(frame).toContain('Strg-C zum Beenden drücken')
      unmount()
    } finally {
      if (previousConfig === undefined) delete process.env.REEVES_CONFIG
      else process.env.REEVES_CONFIG = previousConfig
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})
