import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HebrewVerse } from '@/components/reader/hebrew-text'
import type { Verse } from '@/data/tanakh'

const booksDir = join(process.cwd(), 'data', 'generated', 'books')
const derived = existsSync(join(booksDir, 'deut.json'))
const maybe = derived ? describe : describe.skip

const css = readFileSync(join(process.cwd(), 'src', 'app', 'globals.css'), 'utf8')

type BookData = Record<string, Array<{
  number: number
  punctuation?: string
  words: Array<{
    id: string
    text: string
    segments?: Array<{ text: string; kind: 'large' | 'small' | 'suspended' }>
  }>
}>>

function loadVerse(bookId: string, chapter: number, verse: number) {
  const book = JSON.parse(readFileSync(join(booksDir, `${bookId}.json`), 'utf8')) as BookData
  return book[String(chapter)]?.find((v) => v.number === verse)
}

maybe('Masoretic special letters in generated corpus', () => {
  it('preserves the enlarged ayin and dalet in Deuteronomy 6:4', () => {
    const v = loadVerse('deut', 6, 4)
    expect(v).toBeDefined()
    expect(v!.words[0].text).toBe('שְׁמַ֖ע')
    expect(v!.words[0].segments).toEqual([
      { text: 'שְׁמַ֖', kind: 'normal' },
      { text: 'ע', kind: 'large' },
    ])
    expect(v!.words[5].text).toBe('אֶחָֽד')
    expect(v!.words[5].segments).toEqual([
      { text: 'אֶחָֽ', kind: 'normal' },
      { text: 'ד', kind: 'large' },
    ])
  })

  it('preserves all 11 special-size and suspended letters across the Tanakh without dropping characters', () => {
    const cases: Array<[string, number, number, number, string, string]> = [
      ['deut', 6, 4, 0, 'שְׁמַ֖ע', 'large'],
      ['deut', 6, 4, 5, 'אֶחָֽד', 'large'],
      ['lev', 11, 42, 3, 'גָּח֜וֹן', 'large'],
      ['num', 27, 5, 3, 'מִשְׁפָּטָ֖ן', 'large'],
      ['isa', 44, 14, 11, 'אֹ֖רֶן', 'small'],
      ['jer', 39, 13, 4, 'וּנְבֽוּשַׁזְבָּן֙', 'small'],
      ['prov', 16, 28, 4, 'וְ֝נִרְגָּ֗ן', 'small'],
      ['judg', 18, 30, 10, 'מְנַשֶּׁ֜ה', 'suspended'],
      ['ps', 80, 14, 2, 'מִיָּ֑עַר', 'suspended'],
      ['job', 38, 13, 4, 'רְשָׁעִ֣ים', 'suspended'],
      ['job', 38, 15, 1, 'מֵרְשָׁעִ֣ים', 'suspended'],
    ]
    for (const [bookId, ch, vs, wi, expectedText, kind] of cases) {
      const v = loadVerse(bookId, ch, vs)
      const word = v?.words[wi]
      expect(word?.text, `${bookId} ${ch}:${vs} word ${wi}`).toBe(expectedText)
      expect(word?.segments?.some((s) => s.kind === kind), `${bookId} ${ch}:${vs} kind ${kind}`).toBe(true)
      expect(word?.segments?.map((s) => s.text).join('')).toBe(expectedText)
    }
  })

  it('retains inverted nun punctuation on all 9 Masoretic occurrences', () => {
    const expected: Array<[string, number, number]> = [
      ['num', 10, 34],
      ['num', 10, 36],
      ['ps', 107, 20],
      ['ps', 107, 21],
      ['ps', 107, 22],
      ['ps', 107, 23],
      ['ps', 107, 24],
      ['ps', 107, 25],
      ['ps', 107, 39],
    ]
    for (const [bookId, ch, vs] of expected) {
      const v = loadVerse(bookId, ch, vs)
      expect(v?.punctuation, `${bookId} ${ch}:${vs}`).toContain('׆')
    }
  })
})

describe('Masoretic letter rendering & CSS', () => {
  it('renders large, small, suspended segments and inverted nun', () => {
    const verse: Verse = {
      number: 4,
      hebrew: 'שְׁמַ֖ע אֶחָֽד׃',
      english: 'Hear, O Israel',
      punctuation: '׃׆',
      words: [
        {
          id: '05WH5',
          text: 'שְׁמַ֖ע',
          lemma: '8085',
          morphology: 'HVqv2ms',
          morphologyLabel: 'Verb',
          lexiconId: 'nam',
          segments: [
            { text: 'שְׁמַ֖', kind: 'normal' },
            { text: 'ע', kind: 'large' },
          ],
        },
        {
          id: '07EnX',
          text: 'מְנַשֶּׁ֜ה',
          lemma: '4519',
          morphology: 'HNp',
          morphologyLabel: 'Proper name',
          lexiconId: 'x',
          segments: [
            { text: 'מְ', kind: 'normal' },
            { text: 'נַ', kind: 'suspended' },
            { text: 'שֶּׁ֜ה', kind: 'normal' },
          ],
        },
      ],
    }
    const { container } = render(
      <HebrewVerse
        verse={verse}
        selectedWordId={undefined}
        activeWordId={undefined}
        onSelectWord={() => {}}
        notes={undefined}
        onOpenNote={() => {}}
      />,
    )
    const large = container.querySelector('.letter-large')
    expect(large?.textContent).toBe('ע')
    const suspended = container.querySelector('.letter-suspended')
    expect(suspended?.textContent).toBe('נַ')
    const nun = container.querySelector('.reversed-nun')
    expect(nun?.textContent).toBe('׆')
  })

  it('defines styles for large, small, suspended letters and inverted nun', () => {
    expect(css).toContain('.letter-large')
    expect(css).toContain('.letter-small')
    expect(css).toContain('.letter-suspended')
    expect(css).toContain('.reversed-nun')
  })
})
