import { NextResponse } from 'next/server'
import { getLexiconById, getPublicLexiconForWord } from '@/lib/corpus'

/**
 * Returns the full OSHB Hebrew Lexicon entry for one lexicon id, alongside
 * the matching sanitized modern lexicon entry (resolved by wordId first, then
 * lexiconId). The chapter API only sends `lexiconId` per word so chapter
 * payloads stay small.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const id = params.get('id')
  const wordId = params.get('wordId')
  if (!id) return NextResponse.json({ error: 'The "id" parameter is required.' }, { status: 400 })

  const [entry, publicEntry] = await Promise.all([
    getLexiconById(id),
    getPublicLexiconForWord(id, wordId).catch(() => undefined),
  ])
  if (!entry) return NextResponse.json({ error: `No lexicon entry with id "${id}".` }, { status: 404 })

  return NextResponse.json(
    publicEntry ? { entry, publicEntry } : { entry },
    { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=31536000, stale-while-revalidate=86400' } },
  )
}
