import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StudyPanel } from '@/components/reader/study-panel'
import type { LexiconEntry, PublicLexiconEntry, Word } from '@/data/tanakh'
import { getPublicLexiconForWord } from '@/lib/corpus'

const externalDir = join(process.cwd(), 'data', 'external')
const generatedDir = join(process.cwd(), 'data', 'generated')
const hasData = existsSync(join(externalDir, 'public-lexicon.json'))
  && existsSync(join(externalDir, 'vocab-word-map.json'))
  && existsSync(join(generatedDir, 'books', 'gen.json'))

const describeWithData = hasData ? describe : describe.skip

describeWithData('public lexicon and word-in-text mapping', () => {
  it('contains sanitized public entries with no HALOT/KBL markers', () => {
    const raw = readFileSync(join(externalDir, 'public-lexicon.json'), 'utf8')
    const parsed = JSON.parse(raw) as Record<string, PublicLexiconEntry>
    expect(Object.keys(parsed).length).toBeGreaterThan(8000)
    expect(/\b(?:HALOT|KBL|Vrss\.?|Gesenius|Köhler|Baumgartner)\b/.test(raw)).toBe(false)
  })

  it('disambiguates homographs per word occurrence in text', async () => {
    const gen = JSON.parse(readFileSync(join(generatedDir, 'books', 'gen.json'), 'utf8')) as Record<string, Array<{ number: number; words: Array<{ id: string; text: string; lexiconId: string }> }>>
    const prov = JSON.parse(readFileSync(join(generatedDir, 'books', 'prov.json'), 'utf8')) as Record<string, Array<{ number: number; words: Array<{ id: string; text: string; lexiconId: string }> }>>

    const gen14v19El = gen['14'].find((v) => v.number === 19)!.words.find((w) => w.lexiconId === 'aqq')!
    const prov3v27El = prov['3'].find((v) => v.number === 27)!.words.find((w) => w.lexiconId === 'aqq')!

    const godEntry = await getPublicLexiconForWord(gen14v19El.lexiconId, gen14v19El.id)
    const powerEntry = await getPublicLexiconForWord(prov3v27El.lexiconId, prov3v27El.id)

    expect(godEntry?.id).toBe(1919)
    expect(godEntry?.def).toContain('god')
    expect(powerEntry?.id).toBe(1918)
  })
})

describe('StudyPanel dual-lexicon tabs and word audio', () => {
  const sampleWord: Word = {
    id: '01Nvk',
    text: 'בָּרָ֣א',
    lemma: '1254 a',
    morphology: 'HVqp3ms',
    morphologyLabel: 'Hebrew: Verb qal perfect third person masculine singular',
    lexiconId: 'bxy',
  }

  const sampleOshb: LexiconEntry = {
    id: 'bxy',
    headword: 'בָּרָא',
    transliteration: 'bārāʾ',
    gloss: 'create',
    definition: 'shape, create',
    morphology: 'v',
    partOfSpeech: ['verb'],
    senses: [{ stem: 'Qal', text: 'shape, fashion, create', references: ['Gn 1:1'] }],
    references: ['Gn 1:1'],
  }

  const samplePublic: PublicLexiconEntry = {
    id: 2782,
    hw: 'ברא',
    hnum: 'I',
    pos: 'verb',
    def: '',
    audio: true,
    sections: [
      {
        label: 'Qal',
        kind: 'stem',
        is_conjectural: false,
        summary: '',
        senses: [
          {
            number: '1',
            condition: 'subject invariably God',
            gloss: 'to create',
            sub_senses: [{ label: 'a', condition: '', gloss: 'heavens and earth' }],
          },
        ],
      },
    ],
  }

  it('switches between OSHB Lexicon and Modern tabs and exposes pronunciation button', () => {
    window.localStorage?.removeItem?.('web-tanakh-lexicon-tab')
    render(
      <StudyPanel
        word={sampleWord}
        entry={sampleOshb}
        publicEntry={samplePublic}
        loading={false}
        lemmaNotes={[]}
        places={[]}
        renderNoteButton={() => null}
        onDismiss={() => {}}
        onOpenOccurrences={() => {}}
        onSelectRelationship={() => {}}
      />,
    )

    expect(screen.getByRole('button', { name: /Pronounce/i })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'OSHB Lexicon' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('shape, fashion, create')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Modern' }))
    expect(screen.getByRole('tab', { name: 'Modern' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('to create')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '+1 detail' }))
    expect(screen.getByText('heavens and earth')).toBeTruthy()
  })
})
