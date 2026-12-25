import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GameMode } from '@typing-adventure/game-engine'
import type { WordPackSummary } from '@/lib/api/wordpacks'
import { WordPackField } from '../WordPackField'

const pack = (id: string, name: string): WordPackSummary => ({
  id,
  name,
  level: 'easy',
  category: null,
  isDefault: false,
  wordCount: 2,
  words: ['zebra', 'koala'],
})

const PACKS = [pack('p1', 'Animals'), pack('p2', 'Zoo')]

const render = (
  gameMode: GameMode,
  wordPacks: WordPackSummary[] = PACKS,
  selected: string | null = 'p2',
) =>
  renderToStaticMarkup(
    <WordPackField
      gameMode={gameMode}
      wordPacks={wordPacks}
      selectedWordPackId={selected}
      lang="vi"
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
})
