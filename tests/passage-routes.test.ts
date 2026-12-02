import { describe, expect, it } from 'vitest'
import { getBookById } from '@/lib/books'
import {
  listPassages,
  parseVerseHash,
  passageDescription,
  passagePath,
  passageTitle,
  SITE_URL,
  versePath,
  verseTitle,
} from '@/lib/passage'

describe('passage routes', () => {
  it('builds a shareable path for every chapter', () => {
    expect(passagePath('gen', 1)).toBe('/gen/1')
    expect(passagePath('ps', 150)).toBe('/ps/150')
  })

  it('rejects unknown books when building paths', () => {
    expect(() => passagePath('bogus', 1)).toThrow()
    expect(() => passagePath('gen', 51)).toThrow()
  })

  it('lists every chapter exactly once', () => {
    const passages = listPassages()
    expect(passages).toHaveLength(929)
    expect(passages[0]).toEqual({ book: 'gen', chapter: 1 })
    expect(passages.at(-1)).toEqual({ book: 'chr2', chapter: 36 })
    const keys = new Set(passages.map((p) => `${p.book}:${p.chapter}`))
    expect(keys.size).toBe(passages.length)
  })

  it('titles name the book in English and Hebrew', () => {
    const book = getBookById('gen')!
    expect(passageTitle(book, 1)).toContain('Genesis 1')
    expect(passageTitle(book, 1)).toContain('בראשית')
  })

  it('describes the chapter for search results', () => {
    const book = getBookById('ps')!
    const description = passageDescription(book, 23)
    expect(description).toContain('Psalms 23')
    expect(description).toContain('Hebrew')
  })

  it('points at the production origin', () => {
    expect(SITE_URL).toBe('https://openhebrewbible.com')
  })

  it('builds short verse links and parses all supported hash forms', () => {
    expect(versePath('deut', 6, 4)).toBe('/deut/6#v4')
    expect(parseVerseHash('#v4')).toBe(4)
    expect(parseVerseHash('#4')).toBe(4)
    expect(parseVerseHash('#verse-deut-6-4')).toBe(4)
    expect(parseVerseHash('#verse-gen-1-12')).toBe(12)
    expect(parseVerseHash('')).toBeUndefined()
    expect(parseVerseHash('#bogus')).toBeUndefined()
    expect(parseVerseHash('#v0')).toBeUndefined()
  })

  it('titles verse pages with book, chapter, and verse', () => {
    const book = getBookById('deut')!
    expect(verseTitle(book, 6, 4)).toContain('Deuteronomy 6:4')
    expect(verseTitle(book, 6, 4)).toContain('דברים')
  })
})
