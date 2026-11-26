import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Reader from '@/components/reader'
import type { Verse } from '@/data/tanakh'
import { validateBookChapter } from '@/lib/books'
import { getBook } from '@/lib/corpus'
import { listPassages, passageDescription, passagePath, passageTitle, SITE_URL } from '@/lib/passage'

type Params = { book: string; chapter: string }

export function generateStaticParams(): Params[] {
  return listPassages().map((passage) => ({ book: passage.book, chapter: String(passage.chapter) }))
}

export const dynamicParams = false

async function loadPassage(bookId: string, chapterParam: string) {
  const validated = validateBookChapter(bookId, chapterParam)
  if (!validated.ok) return undefined
  const { book, chapter } = validated.value
  let chapters
  try {
    chapters = await getBook(book.id)
  } catch {
    return undefined
  }
  const selected = chapters[String(chapter)] ?? []
  const verses: Verse[] = selected.map((verse) => ({
    ...verse,
    english: verse.english ?? '',
    words: verse.words.map((word) => ({
      ...word,
      morphologyLabel: word.morphologyLabel ?? word.morphology,
      lexiconId: word.lexiconId ?? '',
    })),
  }))
  return { book, chapter, verses }
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { book: bookId, chapter: chapterParam } = await params
  const passage = await loadPassage(bookId, chapterParam)
  if (!passage) return {}
  const { book, chapter, verses } = passage
  const firstEnglish = verses[0]?.english ? ` ${verses[0].english.slice(0, 120)}…` : ''
  return {
    title: passageTitle(book, chapter),
    description: `${passageDescription(book, chapter)}${firstEnglish ? ` Begins: ${firstEnglish}` : ''}`,
    alternates: { canonical: `${SITE_URL}${passagePath(book.id, chapter)}` },
    openGraph: {
      title: passageTitle(book, chapter),
      description: passageDescription(book, chapter),
      url: `${SITE_URL}${passagePath(book.id, chapter)}`,
      siteName: 'Open Hebrew Bible',
      locale: 'en_US',
      type: 'article',
    },
  }
}

export default async function PassagePage({ params }: { params: Promise<Params> }) {
  const { book: bookId, chapter: chapterParam } = await params
  const passage = await loadPassage(bookId, chapterParam)
  if (!passage) notFound()
  const { book, chapter, verses } = passage
  return (
    <Reader
      initialBookId={book.id}
      initialChapter={chapter}
      initialVerses={verses.length > 0 ? verses : undefined}
      syncUrl
    />
  )
}
