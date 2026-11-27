import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getBookById } from '@/lib/books'

type Catalog = {
  sourceUrl?: string
  resources: Array<{
    id: string
    provider: string
    kind: string
    url: string
    embedUrl?: string
    title: string
    targetType: string
    targets: string[]
    status: string
  }>
}

const externalDir = join(process.cwd(), 'data', 'external')
const booksDir = join(process.cwd(), 'data', 'generated', 'books')
const lexiconPath = join(process.cwd(), 'data', 'generated', 'oshb-lexicon.json')

const videoFiles = readdirSync(externalDir)
  .filter((name) => name.endsWith('-videos.json'))
  .sort()

function loadCatalog(name: string): Catalog {
  return JSON.parse(readFileSync(join(externalDir, name), 'utf8')) as Catalog
}

describe('video catalogs structure', () => {
  it('has no duplicate video ids within any catalog', () => {
    for (const file of videoFiles) {
      const catalog = loadCatalog(file)
      const ids = catalog.resources.map((r) => r.id)
      const unique = new Set(ids)
      expect(unique.size, `${file} contains duplicate ids`).toBe(ids.length)
    }
  })

  it('uses valid YouTube URLs and valid chapter ranges', () => {
    for (const file of videoFiles) {
      const catalog = loadCatalog(file)
      for (const r of catalog.resources) {
        expect(r.kind, `${file} ${r.id}`).toBe('video')
        expect(r.url, `${file} ${r.id}`).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/)
        for (const target of r.targets) {
          const parts = target.split(':')
          if (parts[0] === 'chapter') {
            const book = getBookById(parts[1])
            const chapter = Number(parts[2])
            expect(book, `${file} ${r.id} unknown book ${target}`).toBeDefined()
            expect(chapter, `${file} ${r.id} out-of-range chapter ${target}`).toBeGreaterThanOrEqual(1)
            expect(chapter, `${file} ${r.id} out-of-range chapter ${target}`).toBeLessThanOrEqual(book!.chapters)
          }
        }
      }
    }
  })
})

const hasDerived = existsSync(booksDir) && existsSync(lexiconPath)
const maybe = hasDerived ? describe : describe.skip

maybe('video catalogs against generated corpus', () => {
  const lexicon = hasDerived
    ? (JSON.parse(readFileSync(lexiconPath, 'utf8')) as Record<string, { id: string }>)
    : {}
  const validLexiconIds = new Set([
    ...Object.keys(lexicon),
    ...Object.values(lexicon).map((e) => e.id),
  ])

  const verseCache = new Map<string, Map<number, Set<number>>>()
  function hasVerse(bookId: string, chapter: number, verse: number): boolean {
    if (!verseCache.has(bookId)) {
      const file = join(booksDir, `${bookId}.json`)
      if (!existsSync(file)) return false
      const bookData = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Array<{ number: number }>>
      const map = new Map<number, Set<number>>()
      for (const [ch, verses] of Object.entries(bookData)) {
        map.set(Number(ch), new Set(verses.map((v) => v.number)))
      }
      verseCache.set(bookId, map)
    }
    return verseCache.get(bookId)?.get(chapter)?.has(verse) ?? false
  }

  it('every verse target resolves to an actual OSHB corpus verse', () => {
    const invalid: string[] = []
    for (const file of videoFiles) {
      const catalog = loadCatalog(file)
      for (const r of catalog.resources) {
        for (const target of r.targets) {
          if (!target.startsWith('verse:')) continue
          const [, bookId, chStr, vStr] = target.split(':')
          const ch = Number(chStr)
          const v = Number(vStr)
          if (!Number.isInteger(ch) || !Number.isInteger(v) || !hasVerse(bookId, ch, v)) {
            invalid.push(`${file} ${r.id} (${r.title}): ${target}`)
          }
        }
      }
    }
    expect(invalid).toEqual([])
  })

  it('every lemma target resolves to an actual OSHB lexicon entry id', () => {
    const invalid: string[] = []
    for (const file of videoFiles) {
      const catalog = loadCatalog(file)
      for (const r of catalog.resources) {
        for (const target of r.targets) {
          if (!target.startsWith('lemma:oshb-lexicon:')) continue
          const id = target.slice('lemma:oshb-lexicon:'.length)
          if (!validLexiconIds.has(id)) {
            invalid.push(`${file} ${r.id} (${r.title}): ${target}`)
          }
        }
      }
    }
    expect(invalid).toEqual([])
  })
})
