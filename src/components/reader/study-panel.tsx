'use client'

import { useEffect, useRef, useState } from 'react'
import type { GeoPlace, LexiconEntry, LexiconSense, PublicLexiconEntry, PublicLexiconSection, Word } from '@/data/tanakh'
import { PlaceMap } from './place-map'
import type { NoteResource } from './types'

type Relationship = NonNullable<LexiconEntry['lexicalRelationships']>[number]
type LexiconTab = 'oshb' | 'modern'

/**
 * Keyless Google Maps embed for a coordinate pair. lonlat is stored as
 * "lon,lat" (upstream format); the embed wants "lat,lon".
 */
export function mapEmbedUrl(place: GeoPlace) {
  const [lon, lat] = place.lonlat.split(',')
  return `https://www.google.com/maps?q=${lat.trim()},${lon.trim()}&z=9&output=embed`
}

export function mapLinkUrl(place: GeoPlace) {
  const [lon, lat] = place.lonlat.split(',')
  return `https://www.google.com/maps/search/?api=1&query=${lat.trim()},${lon.trim()}`
}

/**
 * Renders the OSHB Hebrew Lexicon sense tree as an outline. Verb entries group
 * senses by verbal stem, so a stem heading may carry no text of its own and
 * exist only to label the numbered senses nested beneath it.
 */
function SenseList({ senses, depth = 0 }: { senses: LexiconSense[]; depth?: number }) {
  return (
    <ol className={depth === 0 ? 'sense-list' : 'sense-list nested'}>
      {senses.map((sense, index) => (
        <li key={`${sense.stem ?? sense.number ?? index}-${sense.text}`}>
          {sense.stem ? <span className="sense-stem">{sense.stem}</span> : null}
          {sense.number ? <span className="sense-number">{sense.number}.</span> : null}
          {sense.text ? <span className="sense-text">{sense.text}</span> : null}
          {sense.references.length ? <small>{sense.references.join('; ')}</small> : null}
          {sense.senses?.length ? <SenseList senses={sense.senses} depth={depth + 1} /> : null}
        </li>
      ))}
    </ol>
  )
}

function PublicSenseTree({ sections, entryId }: { sections: PublicLexiconSection[]; entryId: number }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  useEffect(() => {
    setExpanded({})
  }, [entryId])

  if (!sections.length) return null

  return (
    <div className="public-sense-tree">
      {sections.map((section, secIndex) => (
        <div key={`${section.label || 'default'}-${secIndex}`} className="public-sense-section">
          {section.label ? (
            <div className="public-sense-stem">
              <span className="sense-stem">{section.label}</span>
              {section.is_conjectural ? <span className="public-sense-note">conjectural</span> : null}
            </div>
          ) : null}
          {section.summary ? <p className="public-sense-summary">{section.summary}</p> : null}
          {section.senses.length ? (
            <ol className="sense-list">
              {section.senses.map((sense, senseIndex) => {
                const subKey = `${secIndex}-${sense.number || senseIndex}`
                const isOpen = Boolean(expanded[subKey])
                return (
                  <li key={subKey}>
                    {sense.number ? <span className="sense-number">{sense.number}.</span> : null}
                    {sense.condition ? <span className="public-sense-cond">{sense.condition}: </span> : null}
                    {sense.gloss ? <span className="sense-text">{sense.gloss}</span> : null}
                    {sense.sub_senses.length > 0 ? (
                      <>
                        <button
                          type="button"
                          className="public-subsense-toggle"
                          aria-expanded={isOpen}
                          onClick={() => setExpanded((prev) => ({ ...prev, [subKey]: !prev[subKey] }))}
                        >
                          {isOpen ? 'Hide' : `+${sense.sub_senses.length}`} detail{sense.sub_senses.length === 1 ? '' : 's'}
                        </button>
                        {isOpen ? (
                          <ol className="sense-list nested">
                            {sense.sub_senses.map((sub, subIndex) => (
                              <li key={`${subKey}-${sub.label || subIndex}`}>
                                {sub.label ? <span className="sense-number">{sub.label}.</span> : null}
                                {sub.condition ? <span className="public-sense-cond">{sub.condition}: </span> : null}
                                <span className="sense-text">{sub.gloss}</span>
                              </li>
                            ))}
                          </ol>
                        ) : null}
                      </>
                    ) : null}
                  </li>
                )
              })}
            </ol>
          ) : null}
        </div>
      ))}
    </div>
  )
}

export function StudyPanel({
  word,
  entry,
  publicEntry,
  loading,
  lemmaNotes,
  places,
  renderNoteButton,
  onDismiss,
  onOpenOccurrences,
  onSelectRelationship,
  onStartTour,
}: {
  word: Word | null
  entry: LexiconEntry | undefined
  publicEntry?: PublicLexiconEntry
  loading: boolean
  lemmaNotes: NoteResource[]
  places: GeoPlace[]
  renderNoteButton: (note: NoteResource) => React.ReactNode
  onDismiss: () => void
  onOpenOccurrences: () => void
  onSelectRelationship: (relationship: Relationship) => void
  onStartTour?: () => void
}) {
  const [lexiconTab, setLexiconTab] = useState<LexiconTab>('oshb')
  const [playingAudio, setPlayingAudio] = useState(false)
  const wordAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('web-tanakh-lexicon-tab')
      if (saved === 'oshb' || saved === 'modern') setLexiconTab(saved)
    } catch { /* ignore storage errors */ }
  }, [])

  useEffect(() => {
    const el = wordAudioRef.current
    if (el) {
      el.pause()
      el.currentTime = 0
    }
    setPlayingAudio(false)
    return () => {
      if (wordAudioRef.current) {
        wordAudioRef.current.pause()
        wordAudioRef.current = null
      }
    }
  }, [word?.id, publicEntry?.id])

  function chooseTab(next: LexiconTab) {
    setLexiconTab(next)
    try { window.localStorage.setItem('web-tanakh-lexicon-tab', next) } catch { /* ignore */ }
  }

  function playWordAudio() {
    if (!publicEntry?.audio) return
    const src = `/vocab/media/audio/halot_${publicEntry.id}_word.mp3`
    if (wordAudioRef.current) {
      wordAudioRef.current.pause()
      wordAudioRef.current.currentTime = 0
    }
    const audio = new Audio(src)
    wordAudioRef.current = audio
    audio.onended = () => setPlayingAudio(false)
    audio.onerror = () => setPlayingAudio(false)
    setPlayingAudio(true)
    void audio.play().catch(() => setPlayingAudio(false))
  }
  if (!word) {
    return (
      <aside className="study-panel" aria-live="polite">
        <div className="study-empty">
          <div className="study-icon">✦</div>
          <h2>Choose a word</h2>
          <p>Select any Hebrew word to open its lexicon entry and study notes.</p>
          <div className="study-tip">
            <strong>Reading tip</strong>
            <span>Use the Hebrew-only view for a focused reading, or keep the translation beneath the text.</span>
            {onStartTour ? (
              <button type="button" className="study-tour-link" onClick={onStartTour}>
                Take the interactive site tour →
              </button>
            ) : null}
          </div>
        </div>
      </aside>
    )
  }

  if (loading) {
    return (
      <aside className="study-panel" aria-live="polite">
        <div className="panel-kicker">
          <span>Word study <span>{word.id}</span></span>
          <button type="button" className="study-dismiss" onClick={onDismiss} aria-label="Close word study">Close ×</button>
        </div>
        <div className="study-loading">Loading lexicon entry…</div>
      </aside>
    )
  }

  if (!entry) {
    return (
      <aside className="study-panel" aria-live="polite">
        <div className="panel-kicker">
          <span>Word study <span>{word.id}</span></span>
          <button type="button" className="study-dismiss" onClick={onDismiss} aria-label="Close word study">Close ×</button>
        </div>
        <div className="study-empty">
          <p>No lexicon entry available for this word.</p>
        </div>
      </aside>
    )
  }

  const activeTab: LexiconTab = publicEntry ? lexiconTab : 'oshb'

  return (
    <aside className="study-panel" aria-live="polite">
      <div className="panel-kicker">
        <span>Word study <span>{word.id}</span></span>
        <button type="button" className="study-dismiss" onClick={onDismiss} aria-label="Close word study">Close ×</button>
      </div>

      {word.qere ? (
        <div className="qere-display">
          <div>
            <span className="label">Qere (read)</span>
            <strong dir="rtl" lang="he">{word.qere}</strong>
          </div>
          <div>
            <span className="label">Ketiv (written)</span>
            <strong className="ketiv-value" dir="rtl" lang="he">{word.text}</strong>
          </div>
        </div>
      ) : null}

      <div className="study-head">
        <div className="study-head-row">
          <h2 lang="he">{entry.headword}</h2>
          {publicEntry?.audio ? (
            <button
              type="button"
              className={playingAudio ? 'word-audio-button playing' : 'word-audio-button'}
              onClick={playWordAudio}
              aria-label={`Pronounce ${entry.headword}`}
              title="Pronounce word"
            >
              ▶
            </button>
          ) : null}
        </div>
        <p>{entry.transliteration}</p>
      </div>

      {lemmaNotes.length > 0 && (
        <div className="lemma-note-links">
          {lemmaNotes.map((note) => <span key={note.id}>{renderNoteButton(note)}</span>)}
        </div>
      )}

      <div className="study-section">
        <span className="label">Morphology</span>
        <strong>{word.morphologyLabel}</strong>
        <code>{word.morphology}</code>
      </div>

      {publicEntry ? (
        <div className="lexicon-tabs" role="tablist" aria-label="Lexicon source">
          <button
            type="button"
            role="tab"
            className={activeTab === 'oshb' ? 'lexicon-tab selected' : 'lexicon-tab'}
            aria-selected={activeTab === 'oshb'}
            onClick={() => chooseTab('oshb')}
          >
            OSHB Lexicon
          </button>
          <button
            type="button"
            role="tab"
            className={activeTab === 'modern' ? 'lexicon-tab selected' : 'lexicon-tab'}
            aria-selected={activeTab === 'modern'}
            onClick={() => chooseTab('modern')}
          >
            Modern
          </button>
        </div>
      ) : null}

      {activeTab === 'modern' && publicEntry ? (
        <div role="tabpanel" aria-label="Modern lexicon">
          <div className="study-section entry-meta">
            <div className="public-lexicon-head">
              <span className="label">Lexical entry</span>
              <strong>
                {publicEntry.hnum ? <span className="public-hnum">{publicEntry.hnum} </span> : null}
                <bdi lang="he" dir="rtl">{publicEntry.hw}</bdi>
              </strong>
            </div>
            {publicEntry.pos ? (
              <div><span className="label">Part of speech</span><strong>{publicEntry.pos}</strong></div>
            ) : null}
          </div>

          {publicEntry.def ? (
            <div className="study-section definition">
              <span className="label">Overview</span>
              <p>{publicEntry.def}</p>
            </div>
          ) : null}

          {publicEntry.sections.length > 0 ? (
            <div className="study-section senses">
              <span className="label">Senses</span>
              <PublicSenseTree sections={publicEntry.sections} entryId={publicEntry.id} />
            </div>
          ) : null}

          <div className="study-section">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- /vocab/ is a static PWA served outside Next.js */}
            <a className="public-vocab-link" href="/vocab/#/study">
              Open in Vocabulary Builder ↗
            </a>
          </div>
        </div>
      ) : (
        <div role="tabpanel" aria-label="OSHB Hebrew Lexicon">
          <div className="study-section entry-meta">
            <div><span className="label">Gloss</span><strong>{entry.gloss}</strong></div>
            {entry.partOfSpeech?.length ? (
              <div><span className="label">Part of speech</span><strong>{entry.partOfSpeech.join(' · ')}</strong></div>
            ) : null}
          </div>

          {/* The gloss above is the short form; show the fuller definition only
              when it actually says more. */}
          {entry.definition && entry.definition !== entry.gloss ? (
            <div className="study-section definition">
              <span className="label">Definition</span>
              <p>{entry.definition}</p>
            </div>
          ) : null}

          {entry.senses?.length ? (
            <div className="study-section senses">
              <span className="label">OSHB lexicon senses</span>
              <SenseList senses={entry.senses} />
            </div>
          ) : null}

          {entry.etymology ? (
            <div className="study-section">
              <span className="label">Lexical relationship</span>
              {entry.lexicalRelationships?.length ? (
                <div className="relationship-list">
                  {entry.lexicalRelationships.map((relationship) => (
                    <button type="button" key={relationship.id} onClick={() => onSelectRelationship(relationship)}>
                      <strong lang="he">{relationship.headword}</strong>
                      <span>{relationship.transliteration} · {relationship.gloss}</span>
                    </button>
                  ))}
                </div>
              ) : <p className="metadata-text">No related entries listed.</p>}
            </div>
          ) : null}
        </div>
      )}

      <div className="study-section">
        <span className="label">Occurrences</span>
        <div className="reference-list">
          {entry.references.map((reference) => (
            <button type="button" key={reference} onClick={onOpenOccurrences}>{reference} ↗</button>
          ))}
        </div>
      </div>

      {places.length > 0 && (
        <div className="study-section places">
          <span className="label">Location</span>
          {places.map((place) => (
            <article className="place-card" key={place.id}>
              <header>
                <strong>{place.name}</strong>
                {place.modernName && place.modernName !== place.name ? (
                  <span className="place-modern">modern {place.modernName}</span>
                ) : null}
              </header>
              {place.types.length ? <span className="place-type">{place.types.join(' · ')}</span> : null}

              {place.flags?.length ? (
                <div className="place-flags" role="note">
                  {place.flags.map((flag) => <span key={flag}>⚠ {flag}</span>)}
                </div>
              ) : null}

              <PlaceMap place={place} />

              <div className="place-meta">
                {place.confidence ? (
                  <span className="place-confidence">
                    Identification {place.confidence.voteAverage >= 400 ? 'high' : place.confidence.voteAverage >= 100 ? 'medium' : 'low'} confidence
                    {place.confidence.voteCount > 1 ? ` (${place.confidence.voteCount} sources)` : ''}
                  </span>
                ) : null}
                {place.wikidataId ? (
                  <a className="place-wikidata" href={`https://www.wikidata.org/wiki/${place.wikidataId}`} target="_blank" rel="noreferrer">
                    Wikidata ↗
                  </a>
                ) : null}
              </div>

              <a className="place-link" href={mapLinkUrl(place)} target="_blank" rel="noreferrer">
                Open in Google Maps ↗
              </a>
            </article>
          ))}
        </div>
      )}

      <div className="panel-footer">
        <span>OSHB · WLC</span>
        <span>Source data</span>
      </div>
    </aside>
  )
}
