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

  it('walks through all 7 steps and invokes interactive feature actions', () => {
    const onClose = vi.fn()
    const setEnglishMode = vi.fn()
    const setTranslation = vi.fn()
    const onToggleKetiv = vi.fn()
    const onToggleQere = vi.fn()
    const onJumpReference = vi.fn()
    const onSelectSampleWord = vi.fn()
    const onOpenAudio = vi.fn()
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
        hasSelectedWord={false}
        onOpenAudio={onOpenAudio}
        menuOpen={false}
        setMenuOpen={setMenuOpen}
      />,
    )

    // Step 1: Navigation
    expect(screen.getByRole('dialog').textContent).toContain('Jump to any book, chapter, or verse')
    fireEvent.click(screen.getByRole('button', { name: 'Open book drawer' }))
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
    expect(screen.getByRole('dialog').textContent).toContain('Sefaria-style brackets with live toggles')
    fireEvent.click(screen.getByRole('button', { name: /Ketiv \( \): On/ }))
    expect(onToggleKetiv).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Qere \[ \]: On/ }))
    expect(onToggleQere).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /See Jer 2:33 example/ }))
    expect(onJumpReference).toHaveBeenCalledWith('Jer 2:33')

    // Step 4: Lexicon
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Tap any Hebrew word for BDB lexicon')
    fireEvent.click(screen.getByRole('button', { name: 'Select a word now' }))
    expect(onSelectSampleWord).toHaveBeenCalledTimes(1)

    // Step 5: Audio
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Listen with word-by-word reading highlights')
    fireEvent.click(screen.getByRole('button', { name: 'Open audio player' }))
    expect(onOpenAudio).toHaveBeenCalledTimes(1)

    // Step 6: Resources
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Leningrad Codex scans, study notes & maps')

    // Step 7: Share & Resume -> Done
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }))
    expect(screen.getByRole('dialog').textContent).toContain('Direct verse links and saved position')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
