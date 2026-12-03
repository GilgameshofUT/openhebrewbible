import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { books } from '@/data/tanakh'
import { TopBar } from '@/components/reader/chrome'
import { SiteTour } from '@/components/reader/site-tour'
import { StudyPanel } from '@/components/reader/study-panel'

describe('SiteTour', () => {
  it('exposes the Site tour trigger button in TopBar and StudyPanel empty state', () => {
    const startFromTop = vi.fn()
    render(
      <TopBar
        referenceQuery=""
        setReferenceQuery={() => {}}
        onNavigateReference={() => {}}
        menuOpen={false}
        setMenuOpen={() => {}}
        onStartTour={startFromTop}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Site tour' }))
    expect(startFromTop).toHaveBeenCalledTimes(1)

    const startFromStudy = vi.fn()
    render(
      <StudyPanel
        word={null}
        entry={undefined}
        loading={false}
        lemmaNotes={[]}
        places={[]}
        renderNoteButton={() => null}
        onDismiss={() => {}}
        onOpenOccurrences={() => {}}
        onSelectRelationship={() => {}}
        onStartTour={startFromStudy}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Take the interactive site tour/i }))
    expect(startFromStudy).toHaveBeenCalledTimes(1)
  })

  it('walks through all 9 steps and invokes interactive feature actions', () => {
    const onClose = vi.fn()
    const setEnglishMode = vi.fn()
    const setTranslation = vi.fn()
    const onToggleKetiv = vi.fn()
    const onToggleQere = vi.fn()
    const onJumpReference = vi.fn()
    const onSelectSampleWord = vi.fn()
    const onOpenOccurrences = vi.fn()
    const onOpenFirstVerseNote = vi.fn()
    const onOpenAudio = vi.fn()
    const onOpenManuscript = vi.fn()
    const setMenuOpen = vi.fn()

    render(
      <SiteTour
        open
        onClose={onClose}
        book={books[0]}
        chapter={1}
        englishMode="hidden"
        setEnglishMode={setEnglishMode}
        translation="jps"
        setTranslation={setTranslation}
        qereDisplay={{ showKetiv: true, showQere: true }}
        onToggleKetiv={onToggleKetiv}
        onToggleQere={onToggleQere}
        onJumpReference={onJumpReference}
        onSelectSampleWord={onSelectSampleWord}
        hasSelectedWord
        canOpenOccurrences
        onOpenOccurrences={onOpenOccurrences}
        hasVerseNotes
        onOpenFirstVerseNote={onOpenFirstVerseNote}
        onOpenAudio={onOpenAudio}
        hasManuscript
        onOpenManuscript={onOpenManuscript}
        menuOpen={false}
        setMenuOpen={setMenuOpen}
      />,
    )

    // Step 1: Search & Navigation
    expect(screen.getByRole('dialog').textContent).toContain('Search books, abbreviations, and jump to any verse')
    fireEvent.click(screen.getByRole('button', { name: 'Open book search' }))
    expect(setMenuOpen).toHaveBeenCalledWith(true)

    // Step 2: Translations & Parallel
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Read Hebrew-only, beneath, or side-by-side')
    fireEvent.click(screen.getByRole('button', { name: 'Parallel' }))
    expect(setEnglishMode).toHaveBeenCalledWith('parallel')
    fireEvent.click(screen.getByRole('button', { name: 'Try BSB' }))
    expect(setTranslation).toHaveBeenCalledWith('bsb')

    // Step 3: Ketiv / Qere
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Traditional brackets with live toggles')
    fireEvent.click(screen.getByRole('button', { name: /Ketiv \( \): On/ }))
    expect(onToggleKetiv).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Qere \[ \]: On/ }))
    expect(onToggleQere).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /See Jer 2:33 example/ }))
    expect(onJumpReference).toHaveBeenCalledWith('Jer 2:33')

    // Step 4: Lexicon & Occurrence Search
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Explore morphology, lexicon senses, roots & Bible-wide search')
    fireEvent.click(screen.getByRole('button', { name: 'Select another word' }))
    expect(onSelectSampleWord).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Search all occurrences/ }))
    expect(onOpenOccurrences).toHaveBeenCalledTimes(1)

    // Step 5: Linked Videos & Scholarly Papers
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Watch linked lessons and read journal articles')
    fireEvent.click(screen.getByRole('button', { name: /Open verse videos & papers/ }))
    expect(onOpenFirstVerseNote).toHaveBeenCalledTimes(1)

    // Step 6: Audio
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Listen with word-by-word reading highlights')
    fireEvent.click(screen.getByRole('button', { name: 'Open audio player' }))
    expect(onOpenAudio).toHaveBeenCalledTimes(1)

    // Step 7: Manuscripts
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Inspect the 1008 CE Leningrad Codex')
    fireEvent.click(screen.getByRole('button', { name: 'Open manuscript scan' }))
    expect(onOpenManuscript).toHaveBeenCalledTimes(1)

    // Step 8: Biblical Atlas
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Explore places mentioned in the chapter')
    fireEvent.click(screen.getByRole('button', { name: /See Jonah 1 places/ }))
    expect(onJumpReference).toHaveBeenCalledWith('Jonah 1')

    // Step 9: Share & Resume -> Done
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Direct verse links and saved position')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
