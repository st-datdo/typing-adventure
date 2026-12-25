import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  LESSONS,
  createInitialState,
  type AgeGroup,
  type GameMode,
  type GameResult,
} from '@typing-adventure/game-engine'
import { tReplace } from '@typing-adventure/i18n'
import { useRecordsStore } from '@/stores/records-store'
import { CelebrationModal } from '../CelebrationModal'

const settings = vi.hoisted(() => ({ ageGroup: null as AgeGroup | null }))

vi.mock('@/stores/settings-store', async (importOriginal) => {
  const { useSettingsStore } = await importOriginal<typeof import('@/stores/settings-store')>()
  type Settings = ReturnType<typeof useSettingsStore.getState>
  return {
    useSettingsStore: <T,>(selector: (s: Settings) => T) =>
      selector({ ...useSettingsStore.getState(), ageGroup: settings.ageGroup }),
  }
})

const result: GameResult = {
  wpm: 31,
  cps: 2.6,
  accuracy: 94,
  score: 12345,
  stars: 3,
  timeSeconds: 75,
  wordCount: 10,
  maxCombo: 17,
  mistakeMap: { a: 2, s: 1 },
}

const render = (
  mode: GameMode,
  extra: Record<string, unknown> = {},
  r: Partial<GameResult> = {},
) => {
  const gameState = { ...createInitialState(mode, 'easy', 5), ...extra }
  return renderToStaticMarkup(
    <CelebrationModal
      gameState={gameState}
      result={{ ...result, ...r }}
      onPlayAgain={() => {}}
      onTryLevel={() => {}}
      onPracticeWeak={() => {}}
    />,
  )
}

describe('CelebrationModal', () => {
  it('KR-21 KR-10 shows the same stats as before', () => {
    const html = render('classic')
    expect(html).toContain((12345).toLocaleString())
    expect(html).toContain('1:15')
    expect(html).toContain('2.6')
    expect(html).toContain('>31<')
    expect(html).toContain('94%')
    expect(html).toContain('x17')
    expect(html).toContain('Tuyệt vời!')
  })

  it('KR-10 lesson mode shows the lesson name', () => {
    const html = render('lesson')
    expect(html).toMatch(/cstat-lbl">[^<]*Bài/)
  })

  it('KR-10 challenge shows heart icons with a label and the out-of-lives title', () => {
    const html = render('challenge', { lives: 0 }, { stars: 1 })
    expect(html).toContain('Hết mạng!')
    expect(html).toContain('aria-label="Còn 0/3 mạng"')
    const live = render('challenge', { lives: 2 })
    expect((live.match(/data-icon="heart"/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('KR-10 time attack shows words completed and the clock illustration', () => {
    const html = render('timeAttack', { wordsCompleted: 12 })
    expect(html).toContain('Hết giờ!')
    expect(html).toContain('>12<')
    expect(html).toMatch(
      /<img[^>]*src="\/illustrations\/result-clock\.svg"[^>]*alt=""|<img[^>]*alt=""[^>]*src="\/illustrations\/result-clock\.svg"/,
    )
  })

  it('KR-10 actions follow stars, level and mistakes', () => {
    const html = render('classic')
    expect(html).toContain('ui-btn--go')
    expect(html).toContain('ui-btn--sun')
    const two = render('classic', {}, { stars: 2, mistakeMap: {} })
    expect(two).not.toContain('ui-btn--sun')
    expect(two).not.toContain('Luyện chữ yếu')
    expect(html).toContain('Luyện chữ yếu')
    const hard = renderToStaticMarkup(
      <CelebrationModal
        gameState={{ ...createInitialState('classic', 'hard', 5) }}
        result={result}
        onPlayAgain={() => {}}
        onTryLevel={() => {}}
        onPracticeWeak={() => {}}
      />,
    )
    expect(hard).not.toContain('ui-btn--sun')
  })

  it('KR-04 owl mood follows the result and no emoji remain', () => {
    expect(render('classic')).toContain('data-mood="cheer"')
    expect(render('classic', {}, { stars: 2 })).toContain('data-mood="happy"')
    expect(render('challenge', { lives: 0 }, { stars: 1 })).toContain('data-mood="encourage"')
    for (const html of [
      render('classic'),
      render('challenge', { lives: 2 }),
      render('timeAttack'),
    ]) {
      expect(html).not.toMatch(/🥳|😵|⏰|★|☆|🎮|🔥|❤️/u)
    }
  })

  it('KR-10 the dialog is focusable', () => {
    expect(render('classic')).toMatch(
      /role="dialog"[^>]*tabindex="-1"|tabindex="-1"[^>]*role="dialog"/,
    )
  })

  describe('speed stats by age group', () => {
    const passageIndex = LESSONS.findIndex((l) => l.id === 'passage')
    const wpmStat = '<span class="cstat-val">31</span><span class="cstat-lbl">WPM</span>'

    afterEach(() => {
      settings.ageGroup = null
    })

    it('AC-06 the passage lesson shows WPM, accuracy and stars to every age group', () => {
      for (const ageGroup of ['kid', 'big', null] as const) {
        settings.ageGroup = ageGroup
        const html = render('lesson', { lessonIndex: passageIndex })
        expect(html, String(ageGroup)).toContain(wpmStat)
        expect(html, String(ageGroup)).toContain('94%')
        expect(html, String(ageGroup)).toContain('celebration-stars')
      }
    })

    it('AC-06 other games still hide WPM from kids', () => {
      settings.ageGroup = 'kid'
      expect(render('lesson', { lessonIndex: 0 })).not.toContain('WPM')
      expect(render('classic', { lessonIndex: passageIndex })).not.toContain('WPM')
    })
  })

  describe('ghost', () => {
    const renderGhost = (
      ghostWpm: number | null | undefined,
      mode: GameMode = 'classic',
      done = true,
      wpm = 31,
    ) => {
      const s = createInitialState(mode, 'easy', 5)
      const gameState = { ...s, currentIndex: done ? s.text.length : 3, isFinished: true }
      const props = {
        gameState,
        result: { ...result, wpm },
        onPlayAgain: () => {},
        onTryLevel: () => {},
        onPracticeWeak: () => {},
        ...(ghostWpm === undefined ? {} : { ghostWpm }),
      } as Parameters<typeof CelebrationModal>[0]
      return renderToStaticMarkup(<CelebrationModal {...props} />)
    }

    it('GR-07 shows the beat-yourself line when the ghost is beaten', () => {
      expect(renderGhost(30)).toContain('Vượt chính mình!')
    })

    it('GR-07 hides the line when the ghost is not beaten or absent', () => {
      expect(renderGhost(31)).not.toContain('Vượt chính mình')
      expect(renderGhost(40)).not.toContain('Vượt chính mình')
      expect(renderGhost(null)).not.toContain('Vượt chính mình')
      expect(renderGhost(undefined)).not.toContain('Vượt chính mình')
      expect(renderGhost(30, 'classic', false)).not.toContain('Vượt chính mình')
      expect(renderGhost(30, 'timeAttack')).not.toContain('Vượt chính mình')
    })
  })

  describe('record', () => {
    beforeEach(() => useRecordsStore.getState().clearAll())
    afterEach(() => useRecordsStore.getState().clearAll())

    const renderRecord = (best: number, wpm: number, extra: Record<string, unknown> = {}) => {
      const { records } = useRecordsStore.getState()
      useRecordsStore.setState({
        records: { ...records, bestWpm: { ...records.bestWpm, easy: best } },
      })
      return render('classic', extra, { wpm })
    }

    it('AC-01 equalling the record shows neither the new-record nor the almost line', () => {
      const html = renderRecord(30, 30)
      expect(html).not.toContain('new-record')
      expect(html).not.toContain('record-close')
    })

    it('AC-02 beating the record shows the new-record line', () => {
      expect(renderRecord(30, 31)).toContain('new-record')
    })

    it('AC-03 the first game is a record only when wpm is above zero', () => {
      expect(renderRecord(0, 12)).toContain('new-record')
      expect(renderRecord(0, 0)).not.toContain('new-record')
    })

    it('AC-04 falling 3 wpm short shows the almost line only', () => {
      const html = renderRecord(30, 27)
      expect(html).toContain(
        `<span class="record-close">${tReplace('vi', 'celAlmostRecord', 3)}</span>`,
      )
      expect(html).not.toContain('new-record')
    })

    it.each(['custom', 'weak'])('AC-06 %s practice shows no record line', (practice) => {
      for (const [best, wpm] of [
        [0, 12],
        [30, 31],
        [30, 27],
      ]) {
        const html = renderRecord(best, wpm, { practice })
        expect(html).not.toContain('new-record')
        expect(html).not.toContain('record-close')
      }
    })
  })
})
