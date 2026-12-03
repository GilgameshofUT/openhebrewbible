'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { books, findBook, getBookById, loadChapter, loadLexiconEntry, loadPlacesForLexicon, parseReference, type Book, type GeoPlace, type LexiconEntry, type PublicLexiconEntry, type Verse, type Word } from '@/data/tanakh'
import { parseVerseHash, passagePath, passageTitle, versePath, verseTitle } from '@/lib/passage'
import { ChapterResources } from './chapter-resources'
import { ContextBar, NavigationDrawer, ReaderToolbar, TopBar } from './chrome'
import { ImageViewer, NoteModal, OccurrencesModal } from './modals'
import { ParallelView, PassageView } from './passage'
import { ChapterPlaces } from './places-bar'
import { SiteTour } from './site-tour'
import { StudyPanel } from './study-panel'
import type { EnglishMode, NoteResource, Occurrence, PendingReference, QereDisplay, TranslationId } from './types'
import { useAudio } from './use-audio'
import { useKaraoke } from './use-karaoke'
import { useNotes } from './use-notes'
import { useReadingPosition } from './use-reading-position'

export default function Reader({
  initialBookId,
  initialChapter,
  initialVerse,
  initialVerses,
  syncUrl = false,
}: {
  initialBookId?: string
  initialChapter?: number
  initialVerse?: number
  initialVerses?: Verse[]
  syncUrl?: boolean
} = {}) {
  const initialBook = (initialBookId ? getBookById(initialBookId) : undefined) ?? books[0]
  const [book, setBook] = useState<Book>(initialBook)
  const [chapter, setChapter] = useState(initialChapter ?? 1)
  const [verses, setVerses] = useState<Verse[]>(initialVerses ?? [])
  const [chapterLoading, setChapterLoading] = useState(initialVerses === undefined)

  const [selectedWord, setSelectedWord] = useState<Word | null>(null)
  const [selectedEntry, setSelectedEntry] = useState<LexiconEntry | null>(null)
  const [selectedPublicEntry, setSelectedPublicEntry] = useState<PublicLexiconEntry | null>(null)
  const [selectedPlaces, setSelectedPlaces] = useState<GeoPlace[]>([])
  const [entryLoading, setEntryLoading] = useState(false)
  // Guards against a slow lexicon fetch resolving after a newer selection.
  const entryRequestRef = useRef(0)

  const [occurrencesOpen, setOccurrencesOpen] = useState(false)
  const [occurrences, setOccurrences] = useState<Occurrence[]>([])
  const [occurrenceTotal, setOccurrenceTotal] = useState(0)
  const [occurrencesTruncated, setOccurrencesTruncated] = useState(false)
  const [occurrencesLoading, setOccurrencesLoading] = useState(false)
  const [pendingOccurrence, setPendingOccurrence] = useState<Occurrence | null>(null)

  const [pendingReference, setPendingReference] = useState<PendingReference | null>(
    initialVerse ? { bookId: initialBook.id, chapter: initialChapter ?? 1, verse: initialVerse } : null,
  )
  const [highlightedVerse, setHighlightedVerse] = useState<number | null>(initialVerse ?? null)
  const [copiedVerse, setCopiedVerse] = useState<number | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const [referenceQuery, setReferenceQuery] = useState('')
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const [noteOpen, setNoteOpen] = useState<NoteResource | null>(null)
  const [imageOpen, setImageOpen] = useState<NoteResource | null>(null)
  const [tourOpen, setTourOpen] = useState(false)

  const [englishMode, setEnglishMode] = useState<EnglishMode>('hidden')
  const [translation, setTranslation] = useState<TranslationId>('jps')
  const [qereDisplay, setQereDisplay] = useState<QereDisplay>({ showKetiv: true, showQere: true })

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('web-tanakh-qere-display')
      if (!saved) return
      const parsed = JSON.parse(saved) as Partial<QereDisplay>
      const showKetiv = typeof parsed.showKetiv === 'boolean' ? parsed.showKetiv : true
      const showQere = typeof parsed.showQere === 'boolean' ? parsed.showQere : true
      if (showKetiv || showQere) setQereDisplay({ showKetiv, showQere })
    } catch { /* ignore malformed storage */ }
  }, [])

  const updateQereDisplay = useCallback((updater: (prev: QereDisplay) => QereDisplay) => {
    setQereDisplay((prev) => {
      const next = updater(prev)
      try { window.localStorage.setItem('web-tanakh-qere-display', JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }, [])

  const toggleKetiv = useCallback(() => {
    updateQereDisplay((prev) => prev.showKetiv && !prev.showQere
      ? { showKetiv: false, showQere: true }
      : { showKetiv: !prev.showKetiv, showQere: prev.showQere })
  }, [updateQereDisplay])

  const toggleQere = useCallback(() => {
    updateQereDisplay((prev) => prev.showQere && !prev.showKetiv
      ? { showKetiv: true, showQere: false }
      : { showKetiv: prev.showKetiv, showQere: !prev.showQere })
  }, [updateQereDisplay])

  const audio = useAudio(book.id, chapter)
  const { activeWordId, words } = useKaraoke(audio.frame, audio.nativeAudio, audio.open, audio.active, book.id, chapter)

  // Alignment order is identical to the chapter's word order (enforced by the
  // alignment data-shape tests), so each verse's start is the first word whose
  // alignment window begins. Used by the verse play icons.
  const verseStartById = useMemo(
    () => (words.length ? new Map(words.map((word) => [word.id, word.start])) : new Map<string, number>()),
    [words],
  )
  const verseStarts = useMemo(() => verses.reduce<Record<number, number>>((map, verse) => {
    const first = verse.words[0]?.id
    if (first && verseStartById.has(first)) map[verse.number] = verseStartById.get(first)!
    return map
  }, {}), [verses, verseStartById])
  const { chapterNotes, verseNotes, lemmaNotes, loadLemmaNotes } = useNotes(book.id, chapter)
  const manuscriptNote = useMemo(() => chapterNotes.find((note) => note.title.startsWith('Manuscript')), [chapterNotes])
  const firstVerseNote = useMemo(() => {
    if (highlightedVerse && verseNotes[String(highlightedVerse)]?.length) {
      return verseNotes[String(highlightedVerse)][0]
    }
    const firstKey = Object.keys(verseNotes).map(Number).sort((a, b) => a - b).find((num) => verseNotes[String(num)]?.length)
    return firstKey !== undefined ? verseNotes[String(firstKey)][0] : undefined
  }, [highlightedVerse, verseNotes])
  // A passage URL always wins over the stored position; the stored position
  // is only restored on the root page, which passes no initial book.
  useReadingPosition(book, chapter, setBook, setChapter, setPendingReference, initialBookId === undefined)

  // Server-rendered chapters arrive with their verses, so the first effect run
  // must not refetch (and flash "Loading chapter…") for the same passage.
  const initialKeyRef = useRef(initialVerses ? `${initialBook.id}:${initialChapter ?? 1}:jps` : null)
  const initialUrlRef = useRef<{ bookId: string; chapter: number } | null>(
    initialBookId ? { bookId: initialBook.id, chapter: initialChapter ?? 1 } : null,
  )

  // Support #v5 / #verse-gen-1-5 on load and when the hash changes.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const syncFromHash = () => {
      const target = parseVerseHash(window.location.hash)
      if (!target) return
      setHighlightedVerse(target)
      setPendingReference({ bookId: book.id, chapter, verse: target })
    }
    if (!initialVerse) syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [book.id, chapter, initialVerse])

  // Keep the address bar shareable: every navigation updates the passage URL
  // without wiping a verse hash already pointing at the current chapter.
  useEffect(() => {
    if (!syncUrl || typeof window === 'undefined') return
    if (
      initialVerse
      && initialUrlRef.current?.bookId === book.id
      && initialUrlRef.current?.chapter === chapter
    ) {
      document.title = verseTitle(book, chapter, initialVerse)
      return
    }
    initialUrlRef.current = null
    const targetPath = passagePath(book.id, chapter)
    const nextUrl = window.location.pathname === targetPath
      ? `${targetPath}${window.location.hash}`
      : highlightedVerse
        ? versePath(book.id, chapter, highlightedVerse)
        : targetPath
    window.history.replaceState(null, '', nextUrl)
    document.title = passageTitle(book, chapter)
  }, [syncUrl, book, chapter, initialVerse, highlightedVerse])

  useEffect(() => {
    if (initialKeyRef.current === `${book.id}:${chapter}:${translation}`) {
      initialKeyRef.current = null
      return
    }
    let active = true
    setChapterLoading(true)
    loadChapter(book.id, chapter, translation).then((loaded) => {
      if (active) {
        setVerses(loaded)
        setChapterLoading(false)
      }
    })
    return () => { active = false }
  }, [book.id, chapter, translation])

  const loadEntry = useCallback((id: string, request?: number, wordId?: string) => {
    const guard = request ?? ++entryRequestRef.current
    setEntryLoading(true)
    void loadLexiconEntry(id, wordId).then(({ entry, publicEntry }) => {
      if (entryRequestRef.current === guard) {
        setSelectedEntry(entry ?? null)
        setSelectedPublicEntry(publicEntry ?? null)
        setEntryLoading(false)
      }
    })
  }, [])

  const selectedLexicon = selectedEntry

  // Once the target chapter has loaded, select the word that was clicked in
  // the occurrences list and scroll it into view.
  useEffect(() => {
    if (!pendingOccurrence || !verses.length) return
    const targetVerse = verses.find((verse) => verse.number === pendingOccurrence.verse)
    const targetWord = targetVerse?.words.find((word) => word.lexiconId === selectedWord?.lexiconId)
    if (!targetVerse || !targetWord) return
    setSelectedWord(targetWord)
    if (targetWord.lexiconId) {
      const request = ++entryRequestRef.current
      loadEntry(targetWord.lexiconId, request, targetWord.id)
      void loadPlacesForLexicon(targetWord.lexiconId).then((places) => {
        if (entryRequestRef.current === request) setSelectedPlaces(places)
      })
    }
    setPendingOccurrence(null)
    requestAnimationFrame(() => {
      document
        .getElementById(`verse-${pendingOccurrence.book}-${pendingOccurrence.chapter}-${pendingOccurrence.verse}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }, [verses, pendingOccurrence, selectedWord?.lexiconId, loadEntry])

  useEffect(() => {
    if (!pendingReference || !verses.length) return
    const targetVerse = pendingReference.verse
      ? verses.find((verse) => verse.number === pendingReference.verse)
      : undefined
    if (pendingReference.verse && !targetVerse) return
    setPendingReference(null)
    if (targetVerse) {
      setHighlightedVerse(targetVerse.number)
      requestAnimationFrame(() => {
        document
          .getElementById(`verse-${pendingReference.bookId}-${pendingReference.chapter}-${pendingReference.verse}`)
          ?.scrollIntoView({ behavior: 'instant', block: 'start' })
      })
    }
  }, [verses, pendingReference])

  const copyVerseLink = useCallback((verseNumber: number) => {
    setHighlightedVerse(verseNumber)
    const relative = versePath(book.id, chapter, verseNumber)
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', relative)
      void window.navigator.clipboard?.writeText(`${window.location.origin}${relative}`).catch(() => {})
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
      setCopiedVerse(verseNumber)
      copyTimerRef.current = window.setTimeout(() => setCopiedVerse(null), 1600)
    }
  }, [book.id, chapter])

  async function openOccurrences() {
    if (!selectedWord?.lexiconId) return
    setOccurrencesOpen(true)
    if (occurrences.length || occurrencesLoading) return
    setOccurrencesLoading(true)
    try {
      const response = await fetch(`/api/occurrences?lexiconId=${encodeURIComponent(selectedWord.lexiconId)}`)
      const data = await response.json() as { occurrences?: Occurrence[]; total?: number; truncated?: boolean }
      setOccurrences(data.occurrences ?? [])
      setOccurrenceTotal(data.total ?? data.occurrences?.length ?? 0)
      setOccurrencesTruncated(Boolean(data.truncated))
    } finally {
      setOccurrencesLoading(false)
    }
  }

  const selectWord = useCallback((word: Word) => {
    const request = ++entryRequestRef.current
    setSelectedWord(word)
    setSelectedEntry(null)
    setSelectedPublicEntry(null)
    setSelectedPlaces([])
    setOccurrencesOpen(false)
    setOccurrences([])
    void loadLemmaNotes(word.lexiconId)
    if (word.lexiconId) {
      loadEntry(word.lexiconId, request, word.id)
      void loadPlacesForLexicon(word.lexiconId).then((places) => {
        if (entryRequestRef.current === request) setSelectedPlaces(places)
      })
    } else setEntryLoading(false)
  }, [loadEntry, loadLemmaNotes])

  function goToBook(target: Book) {
    setBook(target)
    setChapter(1)
    setVerses([])
    setHighlightedVerse(null)
    setQuery('')
    setMenuOpen(false)
    setSelectedWord(null)
    setSelectedEntry(null)
    setSelectedPublicEntry(null)
    setSelectedPlaces([])
    setOccurrencesOpen(false)
  }

  function selectChapter(nextChapter: number) {
    setHighlightedVerse(null)
    setChapter(nextChapter)
  }

  function navigate(value: string) {
    const match = findBook(value)
    if (match) goToBook(match)
  }

  function navigateReference(value: string) {
    const parsed = parseReference(value)
    if (!parsed) return
    setBook(parsed.book)
    setChapter(parsed.chapter)
    setHighlightedVerse(parsed.verse ?? null)
    if (parsed.book.id !== book.id || parsed.chapter !== chapter) setVerses([])
    setSelectedWord(null)
    setSelectedEntry(null)
    setSelectedPublicEntry(null)
    setSelectedPlaces([])
    setOccurrencesOpen(false)
    setPendingReference({ bookId: parsed.book.id, chapter: parsed.chapter, verse: parsed.verse })
    if (syncUrl && typeof window !== 'undefined') {
      const nextUrl = parsed.verse
        ? versePath(parsed.book.id, parsed.chapter, parsed.verse)
        : passagePath(parsed.book.id, parsed.chapter)
      window.history.replaceState(null, '', nextUrl)
    }
    setReferenceQuery('')
  }

  function openOccurrence(occurrence: Occurrence) {
    // Occurrences always cite canonical book ids from the corpus.
    const target = books.find((item) => item.id === occurrence.book)
    if (!target) return
    setBook(target)
    setChapter(occurrence.chapter)
    setHighlightedVerse(occurrence.verse)
    setVerses([])
    setSelectedEntry(null)
    setSelectedPublicEntry(null)
    setPendingOccurrence(occurrence)
    setOccurrencesOpen(false)
  }

  function selectRelationship(relationship: NonNullable<LexiconEntry['lexicalRelationships']>[number]) {
    const inChapter = verses.flatMap((verse) => verse.words).find((word) => word.lexiconId === relationship.id)
    if (inChapter) {
      selectWord(inChapter)
      return
    }
    // The related lemma is absent from this chapter, so show the entry alone.
    const request = ++entryRequestRef.current
    setSelectedWord({
      id: relationship.id,
      text: relationship.headword,
      lemma: relationship.headword,
      morphology: '',
      morphologyLabel: 'Lexical relationship',
      lexiconId: relationship.id,
    })
    setSelectedEntry(null)
    setSelectedPublicEntry(null)
    setSelectedPlaces([])
    setOccurrences([])
    setOccurrencesOpen(false)
    void loadLemmaNotes(relationship.id)
    loadEntry(relationship.id, request)
    void loadPlacesForLexicon(relationship.id).then((places) => {
      if (entryRequestRef.current === request) setSelectedPlaces(places)
    })
  }

  const renderNoteButton = useCallback((note: NoteResource) => {
    const variant = note.title.startsWith('Manuscript') ? 'note-link manuscript-link' : 'note-link resource-link'
    return (
      <button key={note.id} type="button" className={variant} onClick={() => setNoteOpen(note)}>
        {note.title} ↗
      </button>
    )
  }, [])

  const selectSampleWord = useCallback(() => {
    const highlighted = highlightedVerse
      ? verses.find((verse) => verse.number === highlightedVerse)?.words ?? []
      : []
    const allWords = [...highlighted, ...verses.flatMap((verse) => verse.words)]
    const candidate = allWords.find((word) => word.qere && word.id !== selectedWord?.id)
      ?? allWords.find((word) => word.lexiconId && word.id !== selectedWord?.id)
      ?? allWords[0]
    if (candidate) selectWord(candidate)
  }, [verses, highlightedVerse, selectedWord?.id, selectWord])

  const passageProps = {
    book,
    chapter,
    verses,
    chapterLoading,
    translation,
    selectedWordId: selectedWord?.id,
    activeWordId,
    showKetiv: qereDisplay.showKetiv,
    showQere: qereDisplay.showQere,
    highlightedVerse,
    copiedVerse,
    onCopyVerseLink: copyVerseLink,
    onSelectWord: selectWord,
    verseNotes,
    onOpenNote: setNoteOpen,
    verseStarts,
    onPlayFromVerse: (verseNumber: number) => {
      const start = verseStarts[verseNumber]
      if (start != null) audio.playFrom(start)
    },
  }

  return (
    <main className="app-shell">
      <TopBar
        referenceQuery={referenceQuery}
        setReferenceQuery={setReferenceQuery}
        onNavigateReference={navigateReference}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        onStartTour={() => setTourOpen(true)}
      />

      {menuOpen && (
        <NavigationDrawer
          query={query}
          setQuery={setQuery}
          onNavigate={navigate}
          currentBookId={book.id}
          onSelectBook={goToBook}
        />
      )}

      <ContextBar book={book} chapter={chapter} setChapter={selectChapter} />
      <ReaderToolbar
        englishMode={englishMode}
        setEnglishMode={setEnglishMode}
        translation={translation}
        setTranslation={setTranslation}
        qereDisplay={qereDisplay}
        onToggleKetiv={toggleKetiv}
        onToggleQere={toggleQere}
      />

      <ChapterResources chapterNotes={chapterNotes} renderNoteButton={renderNoteButton} audio={audio} />

      <ChapterPlaces bookId={book.id} chapter={chapter} />

      <section className={englishMode === 'parallel' ? 'reading-layout parallel' : 'reading-layout'}>
        {englishMode === 'parallel'
          ? <ParallelView {...passageProps} />
          : <PassageView {...passageProps} englishMode={englishMode} />}
        <StudyPanel
          word={selectedWord}
          entry={selectedLexicon ?? undefined}
          publicEntry={selectedPublicEntry ?? undefined}
          loading={entryLoading}
          lemmaNotes={lemmaNotes}
          places={selectedPlaces}
          renderNoteButton={renderNoteButton}
          onDismiss={() => {
            setSelectedWord(null)
            setSelectedEntry(null)
            setSelectedPublicEntry(null)
            setSelectedPlaces([])
          }}
          onOpenOccurrences={openOccurrences}
          onSelectRelationship={selectRelationship}
          onStartTour={() => setTourOpen(true)}
        />
      </section>

      {noteOpen && (
        <NoteModal note={noteOpen} onClose={() => setNoteOpen(null)} onOpenImage={setImageOpen} />
      )}
      {imageOpen && <ImageViewer image={imageOpen} onClose={() => setImageOpen(null)} />}
      {occurrencesOpen && selectedLexicon && (
        <OccurrencesModal
          entry={selectedLexicon}
          occurrences={occurrences}
          total={occurrenceTotal}
          truncated={occurrencesTruncated}
          loading={occurrencesLoading}
          onClose={() => setOccurrencesOpen(false)}
          onOpenOccurrence={openOccurrence}
        />
      )}

      <SiteTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        book={book}
        chapter={chapter}
        englishMode={englishMode}
        setEnglishMode={setEnglishMode}
        translation={translation}
        setTranslation={setTranslation}
        qereDisplay={qereDisplay}
        onToggleKetiv={toggleKetiv}
        onToggleQere={toggleQere}
        onJumpReference={navigateReference}
        onSelectSampleWord={selectSampleWord}
        hasSelectedWord={Boolean(selectedWord)}
        canOpenOccurrences={Boolean(selectedWord?.lexiconId)}
        onOpenOccurrences={() => { void openOccurrences() }}
        hasVerseNotes={Boolean(firstVerseNote)}
        onOpenFirstVerseNote={() => { if (firstVerseNote) setNoteOpen(firstVerseNote) }}
        onOpenAudio={() => audio.setOpen(true)}
        hasManuscript={Boolean(manuscriptNote)}
        onOpenManuscript={() => { if (manuscriptNote) setNoteOpen(manuscriptNote) }}
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
      />

      <footer className="site-footer">
        <span>Open Hebrew Bible · a work in progress</span>
        <span>OSHB Hebrew Bible · Ezra SIL · source details</span>
      </footer>
    </main>
  )
}
