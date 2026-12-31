import { describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { PROVIDERS } from '../src/core/providers.js'

// The targets of a page's Markdown links that name a missing local file. Links in code, external URLs and
// same-page anchors are not checked.
function brokenLinks(file: string): string[] {
  const text = readFileSync(file, 'utf-8')
    .replace(/^ *(```+|~~~+)[\s\S]*?^ *\1/gm, '')
    .replace(/`[^`\n]*`/g, '')
  const targets = [...text.matchAll(/\]\(\s*<?([^)\s>]+)/g)].map(match => match[1])
  return targets.filter(target => {
    if (/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(target)) return false
    return !existsSync(resolve(dirname(file), decodeURI(target.replace(/[?#].*$/, ''))))
  })
}

const pages = ['README.md', 'AGENTS.md']
for (const dir of ['.github', 'docs']) {
  pages.push(...readdirSync(dir).filter(name => name.endsWith('.md')).map(name => join(dir, name)))
}

describe('contributor documentation links', () => {
  it.each(pages)('%s links only to files that exist', page => {
    expect(brokenLinks(page)).toEqual([])
  })

  it('reports a missing file and leaves other links alone', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reeves-docs-links-'))
    try {
      mkdirSync(join(dir, 'docs'))
      writeFileSync(join(dir, 'SECURITY.md'), '')
      writeFileSync(join(dir, 'docs', 'page.md'), [
        '[found](../SECURITY.md) [section](../SECURITY.md#report) [folder](../docs)',
        '[web](https://example.com/missing.md) [mail](mailto:a@example.com) [anchor](#missing)',
        '`[code](code.md)`',
        '```md',
        '[fence](fence.md)',
        '```',
        '[missing](SECURITY.md) [missing section](missing.md#report)',
      ].join('\n'))
      expect(brokenLinks(join(dir, 'docs', 'page.md'))).toEqual(['SECURITY.md', 'missing.md#report'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe('README supported CLI count', () => {
  const readme = readFileSync('README.md', 'utf-8')

  it('badge number matches the provider registry', () => {
    const alt = readme.match(/alt="(\d+) supported coding CLIs"/)
    const badge = readme.match(/badge\/CLIs-(\d+)%20supported/)
    expect(alt).not.toBeNull()
    expect(badge).not.toBeNull()
    expect(Number(alt![1])).toBe(PROVIDERS.length)
    expect(Number(badge![1])).toBe(PROVIDERS.length)
  })

  it('Supported CLIs table row count matches the provider registry', () => {
    const section = readme.split(/^## Supported CLIs$/m)[1]?.split(/^## /m)[0]
    expect(section).toBeDefined()
    const rows = section!.split('\n').filter(line => /^\|[^|]+\| `[^`]+` \|/.test(line))
    expect(rows).toHaveLength(PROVIDERS.length)
  })

  it('tagline provider count matches the registry across English and translated READMEs', () => {
    const namedClis = ['Claude Code', 'Codex', 'Kimi', 'OpenCode', 'Hermes']
    const expectedOther = PROVIDERS.length - namedClis.length
    const files = [
      'README.md',
      'docs/i18n/README.ar.md',
      'docs/i18n/README.de.md',
      'docs/i18n/README.es.md',
      'docs/i18n/README.fr.md',
      'docs/i18n/README.it.md',
      'docs/i18n/README.pt.md',
      'docs/i18n/README.ru.md',
      'docs/i18n/README.tr.md',
      'docs/i18n/README.zh-Hans.md',
    ]
    for (const file of files) {
      const content = readFileSync(file, 'utf-8')
      const line = content.split('\n').find(l => namedClis.every(name => l.includes(name)) && /MCP/.test(l))
      expect(line, `${file} should contain the provider tagline`).toBeDefined()
      const match = line!.match(/\b(\d+)\b/)
      expect(match, `${file} tagline should include the remaining-provider count`).not.toBeNull()
      expect(Number(match![1]), `${file} tagline count`).toBe(expectedOther)
    }
  })
})
