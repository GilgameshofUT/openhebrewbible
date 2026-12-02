import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Reader from '@/components/reader'
import type { Verse } from '@/data/tanakh'
import { validateBookChapter } from '@/lib/books'
import { getBook } from '@/lib/corpus'
import { passagePath, SITE_URL, verseDescription, verseTitle } from '@/lib/passage'

type Params = { book: string; chapter: string; verse: string }

async function loadVersePassage(bookId: string, chapterParam: string, verseParam: string) {
  const validated = validateBookChapter(bookId, chapterParam)
  if (!validated.ok) return undefined
  const verseNumber = Number(verseParam)
  if (!Number.isInteger(verseNumber) || verseNumber < 1) return undefined
  const { book, chapter } = validated.value
  let chapters
  try {
    chapters = await getBook(book.id)
  } catch {
    return undefined
  }
  const selected = chapters[String(chapter)] ?? []
  const target = selected.find((v) => v.number === verseNumber)
  if (!target) return undefined
  const verses: Verse[] = selected.map((verse) => ({
    ...verse,
    english: verse.english ?? '',
    words: verse.words.map((word) => ({
      ...word,
      morphologyLabel: word.morphologyLabel ?? word.morphology,
      lexiconId: word.lexiconId ?? '',
    })),
  }))
  return { book, chapter, verseNumber, target, verses }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { book: bookId, chapter: chapterParam, verse: verseParam } = await params
  const data = await loadVersePassage(bookId, chapterParam, verseParam)
  if (!data) return {}
  const { book, chapter, verseNumber, target } = data
  const url = `${SITE_URL}${passagePath(book.id, chapter)}/${verseNumber}`
  const title = verseTitle(book, chapter, verseNumber)
  const description = verseDescription(book, chapter, verseNumber, target.english)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: 'Open Hebrew Bible',
      locale: 'en_US',
      type: 'article',
    },
  }
}

export default async function VersePage({ params }: { params: Promise<Params> }) {
  const { book: bookId, chapter: chapterParam, verse: verseParam } = await params
  const data = await loadVersePassage(bookId, chapterParam, verseParam)
  if (!data) notFound()
  const { book, chapter, verseNumber, verses } = data
  return (
    <Reader
      initialBookId={book.id}
      initialChapter={chapter}
      initialVerse={verseNumber}
      initialVerses={verses}
      syncUrl
    />
  )
}
