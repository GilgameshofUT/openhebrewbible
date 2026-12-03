import { books, getBookById, type Book } from './books'

/** Canonical origin, overridable for previews via NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://openhebrewbible.com'

/** Shareable path for a chapter, e.g. `/gen/1`. Throws on unknown book/chapter. */
export function passagePath(bookId: string, chapter: number): string {
  const book = getBookById(bookId)
  if (!book) throw new Error(`Unknown book "${bookId}".`)
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) {
    throw new Error(`Chapter ${chapter} is out of range for ${book.name} (1-${book.chapters}).`)
  }
  return `/${bookId}/${chapter}`
}

/** Shareable path anchored directly to a verse, e.g. `/deut/6#v4`. */
export function versePath(bookId: string, chapter: number, verse: number): string {
  if (!Number.isInteger(verse) || verse < 1) {
    throw new Error(`Invalid verse "${verse}".`)
  }
  return `${passagePath(bookId, chapter)}#v${verse}`
}

/** Parses `#v4`, `#4`, or `#verse-deut-6-4` into a positive verse number. */
export function parseVerseHash(hash: string): number | undefined {
  const trimmed = hash.replace(/^#/, '').trim()
  if (!trimmed) return undefined
  const match = trimmed.match(/^(?:v(\d+)|(\d+)|verse-[a-z0-9]+-\d+-(\d+))$/i)
  const num = Number(match?.[1] ?? match?.[2] ?? match?.[3])
  return Number.isInteger(num) && num >= 1 ? num : undefined
}

/** Every addressable passage, in canonical order. 929 entries. */
export function listPassages(): Array<{ book: string; chapter: number }> {
  return books.flatMap((book) =>
    Array.from({ length: book.chapters }, (_, index) => ({ book: book.id, chapter: index + 1 })),
  )
}

/** Search-result title for a chapter page. */
export function passageTitle(book: Book, chapter: number): string {
  return `${book.name} ${chapter} (${book.hebrewName}) in Hebrew – Open Hebrew Bible`
}

/** Search-result title for a single-verse link page. */
export function verseTitle(book: Book, chapter: number, verse: number): string {
  return `${book.name} ${chapter}:${verse} (${book.hebrewName}) in Hebrew – Open Hebrew Bible`
}

/** Search-result description for a chapter page. */
export function passageDescription(book: Book, chapter: number): string {
  return (
    `Read ${book.name} ${chapter} in Hebrew with clickable morphology, ` +
    `the OSHB Hebrew Lexicon, English translations, chapter audio and manuscript links.`
  )
}

/** Search-result description for a single-verse link page. */
export function verseDescription(book: Book, chapter: number, verse: number, english?: string): string {
  const snippet = english ? ` "${english.slice(0, 140)}${english.length > 140 ? '…' : ''}"` : ''
  return `Read ${book.name} ${chapter}:${verse} in Hebrew with clickable morphology and the OSHB Hebrew Lexicon.${snippet}`
}
