// Tests for the New Run entry screen: the message shown until the wizard redirect lands.

import { describe, expect, it, vi } from 'vitest'
import { render } from 'ink-testing-library'
import { NewRun } from '../../../src/surfaces/tui/screens/newrun/NewRun.js'
import { RouterContext } from '../../../src/surfaces/tui/router.js'
import { ToastProvider } from '../../../src/surfaces/tui/contexts/ToastContext.js'
import { LanguageProvider } from '../../../src/surfaces/tui/contexts/LanguageContext.js'
import { loadConfig, saveConfig } from '../../../src/core/config.js'
import { translate } from '../../../src/i18n/catalog.js'
import { LANGUAGE_OPTIONS } from '../../../src/i18n/languages.js'

const ENGLISH = 'Starting wizard...'

describe('NewRun', () => {
  it.each(LANGUAGE_OPTIONS.map(option => option.code))('renders the redirect message in %s', async language => {
    const config = loadConfig()
    config.global.language = language
    saveConfig(config)
    // The redirect is held here, so the frame under test is the one shown before it happens.
    const replace = vi.fn()

    const { lastFrame, unmount } = render(
      <LanguageProvider>
        <ToastProvider>
          <RouterContext.Provider value={{ replace } as any}>
            <NewRun />
          </RouterContext.Provider>
        </ToastProvider>
      </LanguageProvider>,
    )

    try {
      const frame = lastFrame() ?? ''
      expect(frame).toContain(translate(language, 'newRun.startingWizard'))
      if (language === 'en') expect(frame).toContain(ENGLISH)
      else expect(frame).not.toContain(ENGLISH)
      await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('NewRunBasics'))
    } finally {
      unmount()
    }
  })
})
