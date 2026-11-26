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

/** Search-result description for a chapter page. */
export function passageDescription(book: Book, chapter: number): string {
  return (
    `Read ${book.name} ${chapter} in Hebrew with clickable morphology, ` +
    `BDB lexicon entries, English translations, chapter audio and manuscript links.`
  )
}
