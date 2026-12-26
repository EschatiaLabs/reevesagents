import { describe, expect, it } from 'vitest'
import { render } from 'ink-testing-library'
import { loadConfig, saveConfig } from '../../src/core/config.js'
import { LanguageProvider } from '../../src/surfaces/tui/contexts/LanguageContext.js'
import { ModelOptionList } from '../../src/surfaces/tui/components/ModelOptionList.js'

function renderWithLanguage(language: 'en' | 'de' | 'tr') {
  const config = loadConfig()
  config.global.language = language
  saveConfig(config)
  return render(
    <LanguageProvider>
      <ModelOptionList
        provider="cc"
        values={['', 'sonnet', 'opus']}
        current="sonnet"
        selectedIdx={1}
      />
    </LanguageProvider>,
  )
}

describe('ModelOptionList', () => {
  it('renders selectable provider-scoped models', () => {
    const { lastFrame } = renderWithLanguage('en')

    const frame = lastFrame()
    expect(frame).toContain('Model Options')
    expect(frame).toContain('provider default')
    expect(frame).toContain('Provider default')
    expect(frame).toContain('sonnet')
    expect(frame).toContain('selected')
  })

  it('localizes the Provider default hint in German and Turkish while keeping model names untouched', () => {
    const german = renderWithLanguage('de')
    expect(german.lastFrame()).toContain('Provider-Standard')
    expect(german.lastFrame()).toContain('sonnet')
    expect(german.lastFrame()).toContain('opus')
    expect(german.lastFrame()).not.toContain('Provider default')
    german.unmount()

    const turkish = renderWithLanguage('tr')
    expect(turkish.lastFrame()).toContain('Sağlayıcı varsayılanı')
    expect(turkish.lastFrame()).toContain('sonnet')
    expect(turkish.lastFrame()).toContain('opus')
    expect(turkish.lastFrame()).not.toContain('Provider default')
    turkish.unmount()
  })
})
