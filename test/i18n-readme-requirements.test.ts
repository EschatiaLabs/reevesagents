// Issue #543: the translated READMEs must describe the same native Windows support as README.md.
// The requirements paragraph (the one with the Node.js version) must name Windows 10 1809 and
// winmux, and must scope tmux to macOS, Linux and WSL.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const i18nDir = join(process.cwd(), 'docs', 'i18n')

function requirementsParagraph(text: string): string | undefined {
  return text.split(/\n\s*\n/).find((paragraph) => paragraph.includes('22.12') && paragraph.includes('tmux'))
}

describe('translated README requirements', () => {
  it('names native Windows and winmux in every translated README', () => {
    const files = readdirSync(i18nDir).filter((name) => /^README\..+\.md$/.test(name))
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = readFileSync(join(i18nDir, file), 'utf-8')
      expect(text, `${file} is missing winmux`).toMatch(/winmux/i)

      const requirements = requirementsParagraph(text)
      expect(requirements, `${file} has no requirements paragraph with Node and tmux`).toBeDefined()
      expect(requirements, `${file} requirements do not name Windows 10 1809`).toMatch(/Windows\s*10\b[\s\S]*1809|1809/)
      expect(requirements, `${file} requirements do not name winmux`).toMatch(/winmux/i)
      for (const system of ['macOS', 'Linux', 'WSL']) {
        expect(requirements, `${file} requirements do not scope tmux to ${system}`).toContain(system)
      }
    }
  })
})

const OBSOLETE_WINDOWS_CLAIMS = [
  /natives Windows ist kein Ziel/i,
  /Ziele nicht auf natives Windows/i,
  /Windows natif n'est pas une cible/i,
  /Ne visez pas Windows natif/i,
  /Windows nativo no es un objetivo/i,
  /No apuntes a Windows nativo/i,
  /Windows nativo não é um alvo/i,
  /Não tenha o Windows nativo como alvo/i,
  /Windows nativo non è il target/i,
  /Non puntare a Windows nativo/i,
  /yerel Windows hedef değildir/i,
  /Yerel Windows'u hedefleme/i,
  /нативный Windows\s+не является целью/i,
  /Не рассчитывайте на нативный Windows/i,
  /原生 Windows 不是目标/,
  /不要在原生 Windows 上运行/,
  /نظام Windows الأصلي ليس هدفًا/,
  /لا تستهدف نظام Windows الأصلي/,
]

describe('translated AGENTS requirements', () => {
  it('documents native Windows with winmux and removes obsolete WSL-only warnings', () => {
    const files = readdirSync(process.cwd()).filter((name) => /^AGENTS\..+\.md$/.test(name))
    expect(files.length).toBe(9)
    for (const file of files) {
      const text = readFileSync(join(process.cwd(), file), 'utf-8')
      const requirements = requirementsParagraph(text)
      expect(requirements, `${file} has no requirements paragraph with Node and tmux`).toBeDefined()
      expect(requirements, `${file} requirements do not name Node 22.12+`).toContain('22.12+')
      expect(requirements, `${file} requirements do not name tmux 3.0+`).toContain('tmux 3.0+')
      expect(requirements, `${file} requirements do not name Windows 10 1809+`).toMatch(/Windows\s*10\b[\s\S]*1809\+|1809\+/)
      expect(requirements, `${file} requirements do not name winmux`).toMatch(/winmux/i)
      for (const system of ['macOS', 'Linux', 'WSL']) {
        expect(requirements, `${file} requirements do not scope tmux to ${system}`).toContain(system)
      }
      for (const obsolete of OBSOLETE_WINDOWS_CLAIMS) {
        expect(text, `${file} still contains obsolete claim ${obsolete}`).not.toMatch(obsolete)
      }
    }
  })
})
