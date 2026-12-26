import { describe, expect, it } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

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
