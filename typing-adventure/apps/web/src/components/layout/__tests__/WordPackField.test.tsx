import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'
import type { GameMode, Lang } from '@typing-adventure/game-engine'
import type { WordPackSummary } from '@/lib/api/wordpacks'
import { WordPackField } from '../WordPackField'

const pack = (id: string, name: string): WordPackSummary => ({
  id,
  name,
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: 2,
})

const PACKS = [pack('p1', 'Animals'), pack('p2', 'Zoo')]

interface LoadState {
  pending?: string | null
  failed?: boolean
  lang?: Lang
}

const render = (
  gameMode: GameMode,
  wordPacks: WordPackSummary[] = PACKS,
  selected: string | null = 'p2',
  { pending = null, failed = false, lang = 'vi' }: LoadState = {},
) =>
  renderToStaticMarkup(
    <WordPackField
      gameMode={gameMode}
      wordPacks={wordPacks}
      selectedWordPackId={selected}
      pendingPackId={pending}
      loadFailed={failed}
      lang={lang}
      onSelect={() => {}}
    />,
  )

const selectedValues = (html: string) =>
  (html.match(/<option[^>]*>/g) ?? [])
    .filter((o) => o.includes('selected'))
    .map((o) => o.match(/value="([^"]*)"/)?.[1])

describe('WordPackField', () => {
  it('AC-06 is hidden in lesson mode', () => {
    expect(render('lesson')).toBe('')
  })

  it.each(['classic', 'timeAttack', 'challenge'] as const)(
    'AC-06 shows the selected pack in %s',
    (mode) => {
      const html = render(mode)
      expect(html).toContain('id="nav-pack"')
      expect(selectedValues(html)).toEqual(['p2'])
    },
  )

  it('AC-06 selects the default option without a pack', () => {
    expect(selectedValues(render('classic', PACKS, null))).toEqual(['default'])
  })

  it('AC-06 is hidden without word packs', () => {
    expect(render('classic', [])).toBe('')
  })

  it('AC-06 shows the pack being loaded as busy', () => {
    const html = render('classic', PACKS, 'p2', { pending: 'p1' })
    expect(selectedValues(html)).toEqual(['p1'])
    expect(html).toContain('aria-busy="true"')
  })

  it.each(['vi', 'en'] as const)('AC-05 announces a failed load (%s)', (lang) => {
    const html = render('classic', PACKS, 'p2', { failed: true, lang })
    expect(html).toMatch(/role="status"/)
    expect(html).toContain(t(lang, 'wordPackLoadFailed'))
    expect(selectedValues(html)).toEqual(['p2'])
  })

  it('AC-05 stays quiet without a failure', () => {
    expect(render('classic')).not.toContain(t('vi', 'wordPackLoadFailed'))
  })
})
