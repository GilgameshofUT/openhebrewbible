/**
 * Regression tests for Hebrew display details that have repeatedly broken.
 *
 * The qere tooltip and the sof pasuq spacing were each reintroduced and lost
 * several times because nothing asserted them. These tests pin the contract:
 * the tooltip must be driven by a data attribute that is independent of
 * aria-label, and the stylesheet must keep the rules that render both.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HebrewVerse } from '@/components/reader/hebrew-text'
import type { Verse } from '@/data/tanakh'
import { withSofPasuq, plainTranslation, normalizeTranslation } from '@/lib/text'

const css = readFileSync(join(process.cwd(), 'src', 'app', 'globals.css'), 'utf8')
// The word rendering and the note buttons now live in dedicated modules.
const hebrewText = readFileSync(join(process.cwd(), 'src', 'components', 'reader', 'hebrew-text.tsx'), 'utf8')
const readerIndex = readFileSync(join(process.cwd(), 'src', 'components', 'reader', 'index.tsx'), 'utf8')
const reader = `${hebrewText}\n${readerIndex}`

const qereVerse: Verse = {
  number: 33,
  hebrew: 'למדתי׃',
  english: 'thou hast taught',
  words: [
    {
      id: '24Xjv',
      text: 'הָרָע֔וֹת',
      lemma: '7451',
      morphology: 'HTd/Aafpa',
      morphologyLabel: 'noun',
      lexiconId: 'abc',
    },
    {
      id: '24WVH',
      text: 'למדתי',
      qere: 'לִמַּ֖דְתְּ',
      lemma: '3925',
      morphology: 'HVpp2fs',
      morphologyLabel: 'verb',
      lexiconId: 'def',
    },
  ],
}

describe('ketiv and qere display', () => {
  it('defaults to Sefaria-style (ketiv) [qere] inline display', () => {
    const { container } = render(
      <HebrewVerse
        verse={qereVerse}
        selectedWordId={undefined}
        activeWordId={undefined}
        onSelectWord={() => {}}
        notes={undefined}
        onOpenNote={() => {}}
      />,
    )
    const buttons = container.querySelectorAll('button.word')
    expect(buttons).toHaveLength(2)
    expect(buttons[1].textContent).toBe('(למדתי) [לִמַּ֖דְתְּ]')
    expect(buttons[1].className).toContain('has-ketiv-qere')
    expect(buttons[1].className).not.toContain('qere-tooltip')
  })

  it('supports Qere-only and Ketiv-only toggle modes', () => {
    const { container: qereOnly } = render(
      <HebrewVerse
        verse={qereVerse}
        selectedWordId={undefined}
        activeWordId={undefined}
        showKetiv={false}
        showQere={true}
        onSelectWord={() => {}}
        notes={undefined}
        onOpenNote={() => {}}
      />,
    )
    const qBtn = qereOnly.querySelectorAll('button.word')[1]
    expect(qBtn.textContent).toBe('לִמַּ֖דְתְּ')
    expect(qBtn.className).not.toContain('has-ketiv-qere')
    expect(qBtn.className).not.toContain('qere-tooltip')

    const { container: ketivOnly } = render(
      <HebrewVerse
        verse={qereVerse}
        selectedWordId={undefined}
        activeWordId={undefined}
        showKetiv={true}
        showQere={false}
        onSelectWord={() => {}}
        notes={undefined}
        onOpenNote={() => {}}
      />,
    )
    const kBtn = ketivOnly.querySelectorAll('button.word')[1]
    expect(kBtn.textContent).toBe('למדתי')
    expect(kBtn.className).toContain('qere-tooltip')
    expect(kBtn.getAttribute('data-qere')).toBe('לִמַּ֖דְתְּ')
  })

  it('keeps reading highlighting active across all Ketiv/Qere display modes', () => {
    for (const [showKetiv, showQere] of [[true, true], [false, true], [true, false]] as const) {
      const { container } = render(
        <HebrewVerse
          verse={qereVerse}
          selectedWordId={undefined}
          activeWordId="24WVH"
          showKetiv={showKetiv}
          showQere={showQere}
          onSelectWord={() => {}}
          notes={undefined}
          onOpenNote={() => {}}
        />,
      )
      const btn = container.querySelectorAll('button.word')[1]
      expect(btn.className).toContain('active-word')
    }
    expect(css).toContain('.word.has-ketiv-qere.active-word .qere-form')
  })

  it('keeps the ::after tooltip rule for Ketiv-only mode, driven by data-qere', () => {
    expect(css).toContain('.word.has-qere.qere-tooltip::after')
    expect(css).toContain('content: attr(data-qere)')
    expect(css).not.toContain('content: attr(aria-label)')
    expect(css).toMatch(/\.word\.has-qere\.qere-tooltip:hover::after/)
    expect(css).toMatch(/\.word\.has-qere\.qere-tooltip:focus-visible::after/)
  })

  it('emits data-qere at every word render site', () => {
    const renderSites = reader.match(/className=\{wordClass\(/g) ?? []
    const qereAttributes = reader.match(/data-qere=\{word\.qere\}/g) ?? []
    expect(renderSites.length).toBeGreaterThan(0)
    expect(qereAttributes).toHaveLength(renderSites.length)
  })

  it('marks ketiv words with the has-qere class', () => {
    expect(reader).toContain("word.qere ? ' has-qere' : ''")
  })
})

describe('karaoke highlight', () => {
  it('styles the active word class', () => {
    expect(css).toMatch(/\.word\.active-word\s*\{/)
  })

  it('emits the active-word class from wordClass', () => {
    expect(reader).toContain("active ? ' active-word' : ''")
  })
})

describe('karaoke widget events', () => {
  const karaokeSource = readFileSync(join(process.cwd(), 'src', 'components', 'reader', 'use-karaoke.ts'), 'utf8')

  it('binds the event names the player actually dispatches', () => {
    // The player posts lowercase method names ("play", "playProgress",
    // "ready", ...) and api.js dispatches callbacks by that exact string.
    // SC_PLAY never fired; "PLAY" (uppercase) is also wrong — the dispatcher
    // looks up callbacks["play"], not callbacks["PLAY"]. This was the reason
    // the highlight never moved even after the event-name fix landed.
    expect(karaokeSource).toMatch(/\.bind\('ready'/)
    expect(karaokeSource).toMatch(/\.bind\('play'/)
    expect(karaokeSource).toMatch(/\.bind\('pause'/)
    expect(karaokeSource).toMatch(/\.bind\('seek'/)
    expect(karaokeSource).toMatch(/\.bind\('finish'/)
    expect(karaokeSource).toMatch(/\.bind\('playProgress'/)
  })

  it('never binds the invented SC_* or mis-cased event names', () => {
    // Match the bind calls themselves, not source comments: the fix
    // deliberately documents why "SC_PLAY"/"PLAY" are wrong.
    expect(karaokeSource).not.toMatch(/\.bind\('SC_PLAY'/)
    expect(karaokeSource).not.toMatch(/\.bind\('SC_PAUSE'/)
    expect(karaokeSource).not.toMatch(/\.bind\('SC_SEEK'/)
    expect(karaokeSource).not.toMatch(/\.bind\('PLAY'/)
    expect(karaokeSource).not.toMatch(/\.bind\('PAUSE'/)
    expect(karaokeSource).not.toMatch(/\.bind\('SEEK'/)
    expect(karaokeSource).not.toMatch(/\.bind\('READY'/)
    expect(karaokeSource).not.toMatch(/\.bind\('PLAY_PROGRESS'/)
  })

  it('clears the highlight when playback pauses', () => {
    // Without this the last word stayed lit after stopping, so the text
    // appeared to keep highlighting even though the audio had stopped.
    const pauseBinding = karaokeSource.match(/\.bind\('pause'[^\n]*/)?.[0]
    expect(pauseBinding).toBeDefined()
    expect(pauseBinding).toMatch(/setActiveWordId\(undefined\)/)
  })

  it('clears the highlight when the player is torn down', () => {
    // Closing the player unmounts the iframe, which fires neither pause nor
    // finish; only the effect teardown runs. It must clear the highlight and
    // reset lastActive, or the last word stays lit after the player closes
    // and a reopened track on the same word never re-lights.
    const teardown = karaokeSource.match(/const teardown = \(\) => \{[^}]*\}/)?.[0]
    expect(teardown).toBeDefined()
    expect(teardown).toMatch(/setActiveWordId\(undefined\)/)
    expect(teardown).toMatch(/lastActiveRef\.current = undefined/)
  })

  it('does not let the pause-settle playProgress restart the loop', () => {
    // After pause() the widget keeps reporting a settling playhead
    // (playProgress then SEEK). A playProgress handler that unconditionally
    // sets playingRef=true resurrects the rAF loop, so the highlight stops
    // for a split second and then keeps animating — exactly what the user
    // reported. playProgress must only count as live playback when the
    // widget is not known to be paused.
    expect(karaokeSource).toMatch(/\.bind\('playProgress'[\s\S]*?if \(!pausedRef\.current\) playingRef\.current = true/)
    const unconditional = karaokeSource.match(/\.bind\('playProgress'[\s\S]*?\.bind\('play'/)?.[0]
    expect(unconditional).not.toMatch(/^\s*playingRef\.current = true\s*$/m)
    expect(karaokeSource).toMatch(/\.bind\('pause'[\s\S]*?pausedRef\.current = true/)
    expect(karaokeSource).toMatch(/\.bind\('finish'[\s\S]*?pausedRef\.current = true/)
  })
})

describe('soundcloud finish handler', () => {
  const audioSource = readFileSync(join(process.cwd(), 'src', 'components', 'reader', 'use-audio.ts'), 'utf8')

  it('binds finish (lowercase) so the track stops instead of looping', () => {
    // The player dispatches "finish"; binding "FINISH" never fires, so the
    // widget rolled on past the end and the reading appeared to loop.
    expect(audioSource).toMatch(/\.bind\('finish'/)
    expect(audioSource).not.toMatch(/\.bind\('FINISH'/)
  })
})

describe('sof pasuq', () => {
  it('pulls the mark flush against the preceding word', () => {
    const rule = css.match(/\.verse-end-mark\s*\{[^}]*\}/)?.[0]
    expect(rule).toBeDefined()
    expect(rule).toMatch(/margin-inline-start:\s*calc\(/)
  })

  it('appends exactly one sof pasuq', () => {
    expect(withSofPasuq('בְּרֵאשִׁית')).toBe('בְּרֵאשִׁית׃')
    expect(withSofPasuq('בְּרֵאשִׁית׃')).toBe('בְּרֵאשִׁית׃')
    expect(withSofPasuq('בְּרֵאשִׁית׃׃')).toBe('בְּרֵאשִׁית׃')
  })

  it('collapses a maqaf or paseq that precedes the mark', () => {
    expect(withSofPasuq('אוֹר־׃')).toBe('אוֹר׃')
    expect(withSofPasuq('אוֹר׀׃')).toBe('אוֹר׃')
  })
})

describe('chapter resource styling', () => {
  it('defines .chapter-resources exactly once', () => {
    // Three duplicate copies of this block previously fought each other and
    // the last one dropped the container padding.
    const matches = css.match(/^\.chapter-resources \{/gm) ?? []
    expect(matches).toHaveLength(1)
  })

  it('aligns the resource row with the reading column', () => {
    const rule = css.match(/^\.chapter-resources \{[^}]*\}/m)?.[0]
    expect(rule).toContain('max-width')
    expect(rule).toContain('5vw')
  })

  it('styles every button class the reader actually emits', () => {
    const emitted = [...reader.matchAll(/'note-link (manuscript-link|resource-link)'/g)].map((match) => match[1])
    expect(emitted.length).toBeGreaterThan(0)
    for (const className of new Set(emitted)) {
      expect(css).toContain(`.chapter-resource-links .${className}`)
    }
  })
})

describe('translation markup', () => {
  it('converts divine-name spans to sentinels', () => {
    const result = normalizeTranslation('the <span class="divineName">Lord</span> spoke')
    expect(result).toBe('the {{DIVINE_NAME}}Lord{{/DIVINE_NAME}} spoke')
  })

  it('strips bidi control characters', () => {
    expect(normalizeTranslation('a\u200eb\u202ac')).toBe('abc')
  })

  it('flattens markup for plain-text contexts', () => {
    expect(plainTranslation('the <span class="divineName">Lord</span><p>spoke')).toBe('the Lord spoke')
  })

  it('treats both <p1> and <po1> poetry markers as line breaks', () => {
    expect(normalizeTranslation('a<p1>b')).toBe('a\nb')
    expect(normalizeTranslation('a<po1>b')).toBe('a\nb')
  })
})
