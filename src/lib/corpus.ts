/**
 * Server-side data access for the pinned OSHB corpus.
 *
 * Every loader here memoises its parsed result at module scope. Next.js keeps
 * the module instance alive across requests, so a given artifact is read and
 * parsed once per server process rather than once per request.
 *
 * The promise itself is cached (not the resolved value) so that concurrent
 * requests arriving during a cold read share one file read instead of racing.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const generated = join(process.cwd(), 'data', 'generated')
const external = join(process.cwd(), 'data', 'external')
const sourcesDir = join(process.cwd(), 'data', 'sources')

export type WordSegmentKind = 'normal' | 'large' | 'small' | 'suspended'
export type WordSegment = { text: string; kind: WordSegmentKind }

export type CorpusWord = {
  id: string
  text: string
  segments?: WordSegment[]
  qere?: string
  lemma: string
  morphology: string
  morphologyLabel?: string
  lexiconId?: string | null
}

export type CorpusVerse = {
  number: number
  hebrew: string
  punctuation?: string
  english?: string
  englishReference?: string
  words: CorpusWord[]
}

export type BookChapters = Record<string, CorpusVerse[]>

export type LexiconSense = {
  number?: string
  stem?: string
  text: string
  references: string[]
  senses?: LexiconSense[]
}

export type LexiconEntry = {
  id: string
  headword: string
  transliteration: string
  gloss: string
  definition: string
  morphology: string
  partOfSpeech?: string[]
  senses?: LexiconSense[]
  strongs?: string
  twot?: string
  lexicalIndexId?: string
  bdbId?: string
  bdbRoot?: string
  etymology?: string
  lexicalRelationships?: Array<{ id: string; headword: string; transliteration: string; gloss: string }>
  bdbStatus?: string
  references: string[]
}

export type Lexicon = Record<string, LexiconEntry>
export type CitationMap = { jewishToChristian: Record<string, { book: string; chapter: number; verse: number }> }
/** entryId -> [bookId, chapter, verse][] */
export type OccurrenceIndex = Record<string, Array<[string, number, number]>>

export type PublicLexiconSubSense = {
  label: string
  condition: string
  gloss: string
}

export type PublicLexiconSense = {
  number: string
  condition: string
  gloss: string
  sub_senses: PublicLexiconSubSense[]
}

export type PublicLexiconSection = {
  label: string
  kind: 'default' | 'section' | 'stem'
  is_conjectural: boolean
  summary: string
  senses: PublicLexiconSense[]
}

export type PublicLexiconEntry = {
  id: number
  hw: string
  hnum: string
  pos: string
  def: string
  audio: boolean
  sections: PublicLexiconSection[]
}

export type VocabWordMap = {
  byLexiconId: Record<string, number>
  byWordId: Record<string, number>
}

export type ExternalResource = {
  id: string
  provider: string
  kind: string
  url: string
  embedUrl?: string
  title: string
  text?: string
  hebrew?: string
  targets: string[]
  resources?: ExternalResource[]
}

export type GeoPlace = {
  id: string
  name: string
  slug: string
  types: string[]
  lonlat: string
  modernName?: string
  thumbnailUrl?: string
  confidence?: { voteAverage: number; voteCount: number }
  wikidataId?: string
  /** Shape geometry: kind (region/river/etc.) and the id into geometry.json. */
  geometry?: {
    kind: 'point' | 'path' | 'polygon'
    geometryId: string
  }
  flags?: string[]
}

/** Self-hosted shape for a place: polygons and/or polylines, [lat,lng] rings. */
export type GeocodingGeometry = {
  polygons: number[][][][]
  paths: number[][][]
}

/** Verse place mentions and lexicon links, keyed for the reader's lookups. */
export type GeocodingIndex = {
  source: string
  generatedAt: string
  /** placeId -> place. */
  places: Record<string, GeoPlace>
  /** "bookId:chapter:verse" -> placeId[] (Jewish versification). */
  byVerse: Record<string, string[]>
  /** lexicon entry id -> placeId[]. */
  byLexicon: Record<string, string[]>
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T
}

/** Caches a loader's promise so repeated calls reuse one read. */
function memoize<T>(load: () => Promise<T>): () => Promise<T> {
  let cached: Promise<T> | undefined
  return () => {
    // Reset on failure so a transient error does not poison the process.
    cached ??= load().catch((error) => {
      cached = undefined
      throw error
    })
    return cached
  }
}

/** Caches per-key, e.g. one entry per book file. */
function memoizeByKey<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const cache = new Map<string, Promise<T>>()
  return (key: string) => {
    let existing = cache.get(key)
    if (!existing) {
      existing = load(key).catch((error) => {
        cache.delete(key)
        throw error
      })
      cache.set(key, existing)
    }
    return existing
  }
}

/** Loads a single book's chapters (~1-4 MB) rather than the whole corpus. */
export const getBook = memoizeByKey<BookChapters>((bookId) =>
  readJson<BookChapters>(join(generated, 'books', `${bookId}.json`)),
)

export const getLexicon = memoize(() => readJson<Lexicon>(join(generated, 'oshb-lexicon.json')))

let lexiconByIdCache: Map<string, LexiconEntry> | undefined
let lexiconByIdSource: Lexicon | undefined

export async function getLexiconById(id: string): Promise<LexiconEntry | undefined> {
  const lexicon = await getLexicon()
  if (lexiconByIdSource !== lexicon) {
    lexiconByIdCache = new Map(Object.values(lexicon).map((entry) => [entry.id, entry]))
    lexiconByIdSource = lexicon
  }
  return lexiconByIdCache!.get(id)
}

export const getCitationMap = memoize(() =>
  readJson<CitationMap>(join(generated, 'jewish-to-christian-citation-map.json')),
)

export const getOccurrenceIndex = memoize(() =>
  readJson<OccurrenceIndex>(join(generated, 'occurrence-index.json')),
)

export const getGeocodingIndex = memoize(() =>
  readJson<GeocodingIndex>(join(generated, 'geocoding-index.json')),
)

export const getGeocodingGeometry = memoize(() =>
  readJson<Record<string, GeocodingGeometry>>(join(generated, 'geocoding-geometry.json')),
)

export const getExternalCatalog = memoizeByKey<{ resources: ExternalResource[] }>((name) =>
  readJson<{ resources: ExternalResource[] }>(join(external, name)),
)

export const getPublicLexicon = memoize(() =>
  readJson<Record<string, PublicLexiconEntry>>(join(external, 'public-lexicon.json')),
)

export const getVocabWordMap = memoize(() =>
  readJson<VocabWordMap>(join(external, 'vocab-word-map.json')),
)

export async function getPublicLexiconForWord(
  lexiconId: string,
  wordId?: string | null,
): Promise<PublicLexiconEntry | undefined> {
  const [lexicon, wordMap] = await Promise.all([getPublicLexicon(), getVocabWordMap()])
  const aid = (wordId ? wordMap.byWordId[wordId] : undefined) ?? wordMap.byLexiconId[lexiconId]
  if (aid == null) return undefined
  return lexicon[String(aid)]
}

type TranslationBook = { book: string; chapters: Array<{ chapter: string; verses: Array<{ verse: string; text: string }> }> }

/**
 * Translation text keyed as `"<chapter>:<verse>" -> text`, read from the
 * committed data/sources/<translationId> files. Every translation is stored
 * in the corpus's own (Jewish) versification — conversion happens once at
 * import time — so the lookup is direct. A missing file yields an empty map.
 */
export const getTranslationBook = memoizeByKey<Map<string, string>>(async (key) => {
  const [translationId, fileName] = key.split(':')
  try {
    const book = await readJson<TranslationBook>(join(sourcesDir, translationId, `${fileName}.json`))
    const byVerse = new Map<string, string>()
    for (const chapter of book.chapters) {
      for (const verse of chapter.verses) byVerse.set(`${chapter.chapter}:${verse.verse}`, verse.text)
    }
    return byVerse
  } catch {
    return new Map<string, string>()
  }
})

/**
 * Resolves an OSHB lemma to its lexicon key. Lemmas may carry prefixes
 * separated by `/` (e.g. `b/7225`); the lexicon is keyed on the final
 * segment, lowercased and stripped of spaces.
 */
export function lemmaKey(lemma: string) {
  return (lemma.split('/').at(-1) ?? lemma).replaceAll(' ', '').toLowerCase()
}
