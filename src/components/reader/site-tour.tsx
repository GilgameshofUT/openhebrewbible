'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Book } from '@/data/tanakh'
import type { EnglishMode, QereDisplay, TranslationId } from './types'

type TourStep = {
  id: string
  kicker: string
  title: string
  description: string
  selector: string
}

const STEPS: TourStep[] = [
  {
    id: 'navigation',
    kicker: 'Search & Navigation',
    title: 'Search books, abbreviations, and jump to any verse',
    description:
      'Open Navigate to search any of the 39 books by English name, abbreviation, or Hebrew (בראשית), or enter any reference like Gen 1:1, Jonah 2, or תה 23 in Go to.',
    selector: '.navigation-drawer .nav-search, .topbar-start',
  },
  {
    id: 'translations',
    kicker: 'English & Parallel View',
    title: 'Read Hebrew-only, beneath, or side-by-side',
    description:
      'Switch between focused Hebrew-only reading, English beneath each verse, or two-column Parallel view across five public-domain editions (JPS 1917, KJV, WEB, YLT, BSB), all aligned to Jewish versification.',
    selector: '.reader-toolbar',
  },
  {
    id: 'qere',
    kicker: 'Ketiv & Qere',
    title: 'Traditional brackets with live toggles',
    description:
      'Traditional scribal differences appear inline: written (ketiv) in parentheses and read [qere] in square brackets. Toggle either off anytime for clean Qere reading or consonantal Ketiv study.',
    selector: '#verse-jer-2-33 .word.has-qere, .word.has-qere, .qere-toggles',
  },
  {
    id: 'lexicon',
    kicker: 'OSHB Hebrew Lexicon & Occurrence Search',
    title: 'Explore morphology, lexicon senses, roots & Bible-wide search',
    description:
      'Tap any Hebrew word for its entry in the OSHB Hebrew Lexicon: headword, linked vocabulary videos, morphology, hierarchical verbal stems (Qal, Niphal, Piel…), clickable related roots, place maps, and Bible-wide Occurrences search.',
    selector: '.study-panel',
  },
  {
    id: 'notes',
    kicker: 'Videos & Scholarly Papers',
    title: 'Watch linked lessons and read journal articles',
    description:
      'Verses and lemmas link to Hebrew grammar & vocabulary videos (Daily Dose of Hebrew, Carmen Joy Imes, Ken Schenck, Hebreways, Henry Abramson, Gilgamesh) alongside peer-reviewed Vetus Testamentum scholarly papers (🎓) and study notes (📝).',
    selector: '.verse .note-link, .chapter-resource-links .resource-link',
  },
  {
    id: 'audio',
    kicker: 'Chapter Audio & Highlighting',
    title: 'Listen with word-by-word reading highlights',
    description:
      'Play Project 929 or Mechon Mamre recordings (with 0.5×–1× speed controls on Mechon Mamre), or tap ▶ next to any verse number. Spoken words highlight in gold—including the read [qere] form.',
    selector: '.chapter-audio-controls, .chapter-audio',
  },
  {
    id: 'manuscripts',
    kicker: 'Manuscripts',
    title: 'Inspect the 1008 CE Leningrad Codex',
    description:
      'Open high-resolution folio scans of the Leningrad Codex for the current chapter—click any page inside the viewer to pan and zoom.',
    selector: '.chapter-resource-links .manuscript-link, .chapter-resource-links',
  },
  {
    id: 'atlas',
    kicker: 'Biblical Atlas',
    title: 'Explore places mentioned in the chapter',
    description:
      'Click any Places chip to open an interactive map with identification confidence, modern names, Wikidata links, and geographical context for every place in the chapter.',
    selector: '.chapter-place-links, .chapter-places-toggle',
  },
  {
    id: 'links',
    kicker: 'Share & Resume',
    title: 'Direct verse links and saved position',
    description:
      'Click # beside any verse number to copy its direct URL (/book/chapter/verse) and highlight it on arrival. Your reading position is automatically remembered for your next visit.',
    selector: '.verse-link',
  },
]

type Rect = { top: number; left: number; width: number; height: number }

function findTargetElement(selector: string): HTMLElement | null {
  const candidates = selector.split(',').map((part) => part.trim())
  const visibleMatches: HTMLElement[] = []
  for (const candidate of candidates) {
    const matches = [...document.querySelectorAll<HTMLElement>(candidate)]
    for (const el of matches) {
      const box = el.getBoundingClientRect()
      if (box.width <= 0 || box.height <= 0) continue
      if (box.bottom > 0 && box.top < window.innerHeight) return el
      visibleMatches.push(el)
    }
  }
  return visibleMatches[0] ?? null
}

function clampPopoverPosition(target: Rect | null, cardWidth: number, cardHeight: number): { top: number; left: number } {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const pad = 16
  if (!target) {
    return {
      top: Math.max(pad, Math.round((vh - cardHeight) / 2)),
      left: Math.max(pad, Math.round((vw - cardWidth) / 2)),
    }
  }
  const spaceBelow = vh - (target.top + target.height)
  const spaceAbove = target.top
  const spaceLeft = target.left
  const spaceRight = vw - (target.left + target.width)
  let top: number
  let left: number
  if (spaceBelow >= cardHeight + 18) {
    top = target.top + target.height + 14
    const preferredLeft = target.left + Math.min(target.width / 2, cardWidth / 2) - cardWidth / 2
    left = Math.max(pad, Math.min(vw - cardWidth - pad, Math.round(preferredLeft)))
  } else if (spaceAbove >= cardHeight + 18) {
    top = target.top - cardHeight - 14
    const preferredLeft = target.left + Math.min(target.width / 2, cardWidth / 2) - cardWidth / 2
    left = Math.max(pad, Math.min(vw - cardWidth - pad, Math.round(preferredLeft)))
  } else if (spaceLeft >= cardWidth + 24) {
    left = Math.round(target.left - cardWidth - 16)
    top = Math.max(pad, Math.min(vh - cardHeight - pad, Math.round(target.top + 12)))
  } else if (spaceRight >= cardWidth + 24) {
    left = Math.round(target.left + target.width + 16)
    top = Math.max(pad, Math.min(vh - cardHeight - pad, Math.round(target.top + 12)))
  } else {
    top = Math.max(pad, Math.min(vh - cardHeight - pad, Math.round(target.top + 16)))
    const preferredLeft = target.left + Math.min(target.width / 2, cardWidth / 2) - cardWidth / 2
    left = Math.max(pad, Math.min(vw - cardWidth - pad, Math.round(preferredLeft)))
  }
  return { top: Math.round(top), left }
}

export function SiteTour({
  open,
  onClose,
  book,
  chapter,
  englishMode,
  setEnglishMode,
  translation,
  setTranslation,
  qereDisplay,
  onToggleKetiv,
  onToggleQere,
  onJumpReference,
  onSelectSampleWord,
  hasSelectedWord,
  canOpenOccurrences,
  onOpenOccurrences,
  hasVerseNotes,
  onOpenFirstVerseNote,
  onOpenAudio,
  hasManuscript,
  onOpenManuscript,
  menuOpen,
  setMenuOpen,
}: {
  open: boolean
  onClose: () => void
  book: Book
  chapter: number
  englishMode: EnglishMode
  setEnglishMode: (mode: EnglishMode) => void
  translation: TranslationId
  setTranslation: (translation: TranslationId) => void
  qereDisplay: QereDisplay
  onToggleKetiv: () => void
  onToggleQere: () => void
  onJumpReference: (reference: string) => void
  onSelectSampleWord: () => void
  hasSelectedWord: boolean
  canOpenOccurrences: boolean
  onOpenOccurrences: () => void
  hasVerseNotes: boolean
  onOpenFirstVerseNote: () => void
  onOpenAudio: () => void
  hasManuscript: boolean
  onOpenManuscript: () => void
  menuOpen: boolean
  setMenuOpen: (open: boolean) => void
}) {
  const [stepIndex, setStepIndex] = useState(0)
  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [cardPos, setCardPos] = useState<{ top: number; left: number }>({ top: 80, left: 24 })
  const [jumpedFrom, setJumpedFrom] = useState<string | null>(null)
  const cardRef = useRef<HTMLElement | null>(null)

  const step = STEPS[stepIndex]

  useEffect(() => {
    if (!open) {
      setStepIndex(0)
      setJumpedFrom(null)
    }
  }, [open])

  const measure = useCallback(() => {
    if (!open || typeof window === 'undefined') return
    const el = findTargetElement(step.selector)
    if (!el) {
      setTargetRect(null)
      const cardRect = cardRef.current?.getBoundingClientRect()
      setCardPos(clampPopoverPosition(null, cardRect?.width ?? 360, cardRect?.height ?? 260))
      return
    }
    const rect = el.getBoundingClientRect()
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setTargetRect(null)
      const cardRect = cardRef.current?.getBoundingClientRect()
      setCardPos(clampPopoverPosition(null, cardRect?.width ?? 360, cardRect?.height ?? 260))
      return
    }
    const padded: Rect = {
      top: Math.max(4, rect.top - 6),
      left: Math.max(4, rect.left - 6),
      width: Math.min(window.innerWidth - 8, rect.width + 12),
      height: rect.height + 12,
    }
    setTargetRect(padded)
    const cardRect = cardRef.current?.getBoundingClientRect()
    setCardPos(clampPopoverPosition(padded, cardRect?.width ?? 360, cardRect?.height ?? 260))
  }, [open, step.selector])

  // Scroll the highlighted element into view when changing steps, and expand
  // collapsed chapter places so the atlas chips themselves are spotlighted.
  useEffect(() => {
    if (!open || typeof window === 'undefined') return
    if (step.id === 'atlas') {
      document.querySelector<HTMLButtonElement>('.chapter-places-toggle[aria-expanded="false"]')?.click()
    }
    const el = findTargetElement(step.selector)
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.top < 12 || r.bottom > window.innerHeight - 12) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }
    const timer = window.setTimeout(measure, 180)
    return () => window.clearTimeout(timer)
  }, [open, stepIndex, step.id, step.selector, book.id, chapter, englishMode, qereDisplay, hasSelectedWord, hasVerseNotes, measure])

  useLayoutEffect(() => {
    measure()
  }, [measure, stepIndex, book.id, chapter, englishMode, translation, qereDisplay, hasSelectedWord, hasVerseNotes, menuOpen])

  useEffect(() => {
    if (!open) return
    const onUpdate = () => measure()
    window.addEventListener('resize', onUpdate)
    window.addEventListener('scroll', onUpdate, true)
    return () => {
      window.removeEventListener('resize', onUpdate)
      window.removeEventListener('scroll', onUpdate, true)
    }
  }, [open, measure])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setStepIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const jumpToExample = (reference: string) => {
    if (!jumpedFrom) setJumpedFrom(`${book.name} ${chapter}`)
    onJumpReference(reference)
  }

  const restoreOrigin = () => {
    if (!jumpedFrom) return
    onJumpReference(jumpedFrom)
    setJumpedFrom(null)
  }

  const hasQereInView = typeof document !== 'undefined' && Boolean(document.querySelector('.word.has-qere'))
  const hasPlacesInView = typeof document !== 'undefined' && Boolean(document.querySelector('.chapter-places'))

  return (
    <div className="tour-layer" aria-live="polite">
      {targetRect ? (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
          }}
        />
      ) : (
        <div className="tour-scrim" aria-hidden="true" />
      )}

      <aside
        ref={cardRef}
        className="tour-card"
        role="dialog"
        aria-label={`Site tour: ${step.title}`}
        style={{ top: `${cardPos.top}px`, left: `${cardPos.left}px` }}
      >
        <div className="tour-card-header">
          <span className="tour-kicker">{step.kicker} · {stepIndex + 1} / {STEPS.length}</span>
          <button type="button" className="tour-close" onClick={onClose} aria-label="Close site tour">×</button>
        </div>

        <h2 className="tour-title">{step.title}</h2>
        <p className="tour-description">{step.description}</p>

        <div className="tour-actions-inline">
          {step.id === 'navigation' && (
            <>
              <button
                type="button"
                className={menuOpen ? 'tour-try-button active' : 'tour-try-button'}
                onClick={() => {
                  const next = !menuOpen
                  setMenuOpen(next)
                  if (next) window.setTimeout(() => document.getElementById('book-search')?.focus(), 50)
                }}
              >
                {menuOpen ? 'Close book search' : 'Open book search'}
              </button>
              <button type="button" className="tour-try-button" onClick={() => jumpToExample('Jonah 1:1')}>
                Try Jonah 1:1
              </button>
            </>
          )}

          {step.id === 'translations' && (
            <>
              <button
                type="button"
                className={englishMode === 'beneath' ? 'tour-try-button active' : 'tour-try-button'}
                onClick={() => setEnglishMode('beneath')}
              >
                English beneath
              </button>
              <button
                type="button"
                className={englishMode === 'parallel' ? 'tour-try-button active' : 'tour-try-button'}
                onClick={() => setEnglishMode('parallel')}
              >
                Parallel
              </button>
              <button
                type="button"
                className={translation === 'bsb' ? 'tour-try-button active' : 'tour-try-button'}
                onClick={() => {
                  if (englishMode === 'hidden') setEnglishMode('beneath')
                  setTranslation(translation === 'bsb' ? 'jps' : 'bsb')
                }}
              >
                {translation === 'bsb' ? 'Back to JPS' : 'Try BSB'}
              </button>
            </>
          )}

          {step.id === 'qere' && (
            <>
              <button
                type="button"
                className={qereDisplay.showKetiv ? 'tour-try-button active' : 'tour-try-button'}
                onClick={onToggleKetiv}
              >
                Ketiv ( ): {qereDisplay.showKetiv ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                className={qereDisplay.showQere ? 'tour-try-button active' : 'tour-try-button'}
                onClick={onToggleQere}
              >
                Qere [ ]: {qereDisplay.showQere ? 'On' : 'Off'}
              </button>
              {!hasQereInView && (
                <button type="button" className="tour-try-button" onClick={() => jumpToExample('Jer 2:33')}>
                  See Jer 2:33 example →
                </button>
              )}
            </>
          )}

          {step.id === 'lexicon' && (
            <>
              <button type="button" className="tour-try-button" onClick={onSelectSampleWord}>
                {hasSelectedWord ? 'Select another word' : 'Select a word now'}
              </button>
              {canOpenOccurrences && (
                <button type="button" className="tour-try-button" onClick={onOpenOccurrences}>
                  Search all occurrences ↗
                </button>
              )}
            </>
          )}

          {step.id === 'notes' && (
            hasVerseNotes ? (
              <button type="button" className="tour-try-button" onClick={onOpenFirstVerseNote}>
                Open verse videos &amp; papers
              </button>
            ) : (
              <button type="button" className="tour-try-button" onClick={() => jumpToExample('Gen 1:1')}>
                See Gen 1:1 videos &amp; papers →
              </button>
            )
          )}

          {step.id === 'audio' && (
            <button type="button" className="tour-try-button" onClick={onOpenAudio}>
              Open audio player
            </button>
          )}

          {step.id === 'manuscripts' && (
            hasManuscript ? (
              <button type="button" className="tour-try-button" onClick={onOpenManuscript}>
                Open manuscript scan
              </button>
            ) : (
              <button type="button" className="tour-try-button" onClick={() => jumpToExample('Jonah 1')}>
                See Jonah 1 manuscript →
              </button>
            )
          )}

          {step.id === 'atlas' && (
            hasPlacesInView ? (
              <button
                type="button"
                className="tour-try-button"
                onClick={() => {
                  document.querySelector<HTMLButtonElement>('.chapter-places-toggle[aria-expanded="false"]')?.click()
                  window.setTimeout(() => {
                    document.querySelector<HTMLButtonElement>('.place-chip')?.click()
                  }, 0)
                }}
              >
                Open place map
              </button>
            ) : (
              <button type="button" className="tour-try-button" onClick={() => jumpToExample('Jonah 1')}>
                See Jonah 1 places →
              </button>
            )
          )}

          {step.id === 'links' && (
            <button type="button" className="tour-try-button" onClick={() => jumpToExample('Deut 6:4')}>
              Try Deut 6:4 (special letters) →
            </button>
          )}
        </div>

        <div className="tour-footer">
          <div className="tour-dots" role="group" aria-label="Tour steps">
            {STEPS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={idx === stepIndex ? 'tour-dot active' : 'tour-dot'}
                onClick={() => setStepIndex(idx)}
                aria-label={`Step ${idx + 1}: ${item.title}`}
              />
            ))}
          </div>
          <div className="tour-nav">
            {jumpedFrom && (
              <button type="button" className="tour-restore" onClick={restoreOrigin}>
                Back to {jumpedFrom}
              </button>
            )}
            <button
              type="button"
              className="tour-prev"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              Back
            </button>
            {stepIndex < STEPS.length - 1 ? (
              <button
                type="button"
                className="tour-next"
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
              >
                Next →
              </button>
            ) : (
              <button type="button" className="tour-next" onClick={onClose}>
                Done
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
