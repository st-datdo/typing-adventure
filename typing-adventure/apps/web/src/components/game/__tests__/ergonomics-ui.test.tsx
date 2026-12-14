import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t, tReplace, vi as viDict, en as enDict } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { getLessonIntro } from '@typing-adventure/game-engine'
import { LessonIntroView } from '../LessonIntro'
import { PostureGuideView } from '../PostureGuide'
import { BreakReminderView } from '../BreakReminder'

const LANGS = ['vi', 'en'] as const
const dicts: Record<'vi' | 'en', Record<string, string>> = { vi: viDict, en: enDict }

const decode = (s: string) =>
  s
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const strip = (s: string) => decode(s.replace(/<[^>]*>/g, '')).trim()

const expectKey = (key: string) => {
  for (const lang of LANGS) {
    expect(typeof dicts[lang][key], `${lang}.${key}`).toBe('string')
    expect(dicts[lang][key].trim().length, `${lang}.${key}`).toBeGreaterThan(0)
  }
}

const introKeys = (html: string) =>
  [...html.matchAll(/<kbd[^>]*class="intro-key[^"]*"[^>]*>/g)].map((m) => m[0])

const activeFingerIds = (html: string) =>
  [...html.matchAll(/<[^>]*id="([^"]+)"[^>]*class="[^"]*\bfinger--active\b[^"]*"[^>]*>/g)].map(
    (m) => m[1],
  )

const listItems = (html: string) =>
  [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => strip(m[1]))

const buttonTexts = (html: string) =>
  [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) => strip(m[1]))

describe('LessonIntroView', () => {
  const intro = getLessonIntro(0)
  const stepF = intro.demo.find((s) => s.key === 'f')!

  it('ER-05 lesson 0 shows the 9 new keys with only F active', () => {
    const html = renderToStaticMarkup(
      <LessonIntroView lang="vi" title="Home Row" newKeys={intro.newKeys} step={stepF} />,
    )
    const keys = introKeys(html)
    expect(keys).toHaveLength(9)
    expect(keys.every((k) => /data-key="[a-z]"/.test(k))).toBe(true)
    const active = keys.filter((k) => /class="[^"]*\bintro-key--active\b/.test(k))
    expect(active).toHaveLength(1)
    expect(active[0]).toContain('data-key="f"')
  })

  it('ER-05 the hand SVG highlights the left index finger for F', () => {
    const html = renderToStaticMarkup(
      <LessonIntroView lang="vi" title="Home Row" newKeys={intro.newKeys} step={stepF} />,
    )
    expect(activeFingerIds(html)).toEqual(['finger-left-index'])
  })

  it('ER-05 root is .lesson-intro with an .intro-start button', () => {
    expectKey('introStart')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(
        <LessonIntroView
          lang={lang}
          title="Home Row"
          newKeys={intro.newKeys}
          step={stepF}
          onStart={() => {}}
        />,
      )
      expect(html).toMatch(/^<[a-z]+[^>]*class="[^"]*\blesson-intro\b/)
      const start = html.match(
        /<button[^>]*class="[^"]*\bintro-start\b[^"]*"[^>]*>([\s\S]*?)<\/button>/,
      )
      expect(start).toBeTruthy()
      expect(strip(start![1])).toBe(t(lang, 'introStart' as TranslationKey))
    }
  })

  it('ER-05 caption names the finger and key in vi and en', () => {
    expectKey('introFingerKey')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(
        <LessonIntroView lang={lang} title="Home Row" newKeys={intro.newKeys} step={stepF} />,
      )
      const expected = tReplace(
        lang,
        'introFingerKey' as TranslationKey,
        t(lang, 'fingerLeftIndex'),
        'F',
      )
      expect(decode(html)).toContain(expected)
    }
  })

  it('ER-05 review lesson shows the review line and no intro keys', () => {
    expectKey('introReview')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(
        <LessonIntroView lang={lang} title="Home + Top" newKeys={[]} step={null} />,
      )
      expect(introKeys(html)).toHaveLength(0)
      expect(decode(html)).toContain(t(lang, 'introReview' as TranslationKey))
    }
  })
})

describe('PostureGuideView', () => {
  const ITEMS = ['postureFeet', 'postureBack', 'postureShoulders', 'postureHomeKeys']

  it('ER-06 checklist has 4 items in order in vi and en', () => {
    ITEMS.forEach(expectKey)
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(<PostureGuideView lang={lang} onDone={() => {}} />)
      expect(listItems(html)).toEqual(ITEMS.map((k) => t(lang, k as TranslationKey)))
    }
  })

  it('ER-06 shows the F and J bump keys', () => {
    const html = renderToStaticMarkup(<PostureGuideView lang="vi" onDone={() => {}} />)
    const bumps = [
      ...html.matchAll(/<kbd[^>]*class="[^"]*\bhome-bump\b[^"]*"[^>]*>([\s\S]*?)<\/kbd>/g),
    ].map((m) => strip(m[1]))
    expect(bumps).toEqual(['F', 'J'])
  })

  it('ER-06 has a done button in vi and en', () => {
    expectKey('postureDone')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(<PostureGuideView lang={lang} onDone={() => {}} />)
      expect(buttonTexts(html)).toContain(t(lang, 'postureDone' as TranslationKey))
    }
  })
})

describe('BreakReminderView', () => {
  it('ER-07 title shows the minutes played in vi and en', () => {
    expectKey('breakTitle')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(
        <BreakReminderView lang={lang} minutes={20} onDone={() => {}} />,
      )
      expect(dicts[lang].breakTitle).toContain('{0}')
      expect(decode(html)).toContain(tReplace(lang, 'breakTitle' as TranslationKey, 20))
    }
  })

  it('ER-07 lists 3 stretch steps and a done button', () => {
    const STEPS = ['breakStretch1', 'breakStretch2', 'breakStretch3']
    STEPS.forEach(expectKey)
    expectKey('breakDone')
    for (const lang of LANGS) {
      const html = renderToStaticMarkup(
        <BreakReminderView lang={lang} minutes={20} onDone={() => {}} />,
      )
      expect(listItems(html)).toEqual(STEPS.map((k) => t(lang, k as TranslationKey)))
      expect(buttonTexts(html)).toContain(t(lang, 'breakDone' as TranslationKey))
    }
  })
})
