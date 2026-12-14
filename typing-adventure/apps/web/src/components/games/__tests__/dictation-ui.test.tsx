import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { t } from '@typing-adventure/i18n'
import type { DictationAnswer } from '@typing-adventure/game-engine'
import { DictationReview } from '../DictationReview'

const mistakes: DictationAnswer[] = [
  { word: 'cat', typed: 'cxt', correct: false, hinted: false },
  { word: 'school', typed: 'skool', correct: false, hinted: true },
]

describe('DictationReview', () => {
  it('DC-07 renders one row per wrong word with the typed text and the correct word', () => {
    const html = renderToStaticMarkup(<DictationReview mistakes={mistakes} />)
    const rows = html.match(/class="dictation-review-row"[\s\S]*?<\/li>/g) ?? []
    expect(rows).toHaveLength(2)
    expect(rows[0]).toContain('cxt')
    expect(rows[0]).toContain('cat')
    expect(rows[1]).toContain('skool')
    expect(rows[1]).toContain('school')
    expect(html).not.toContain(t('vi', 'gameDictationAllCorrect'))
  })

  it('DC-07 shows gameDictationAllCorrect when there are no mistakes', () => {
    const html = renderToStaticMarkup(<DictationReview mistakes={[]} />)
    expect(html).toContain(t('vi', 'gameDictationAllCorrect'))
    expect(html).not.toContain('dictation-review-row')
  })
})
