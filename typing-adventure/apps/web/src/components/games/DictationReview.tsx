'use client'

import { t } from '@typing-adventure/i18n'
import type { DictationAnswer } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'

interface DictationReviewProps {
  mistakes: DictationAnswer[]
}

export function DictationReview({ mistakes }: DictationReviewProps) {
  const lang = useSettingsStore((s) => s.lang)

  if (mistakes.length === 0) {
    return <p className="dictation-review-ok">🎉 {t(lang, 'gameDictationAllCorrect')}</p>
  }

  return (
    <div className="dictation-review">
      <h2 className="dictation-review-title">{t(lang, 'gameDictationReview')}</h2>
      <ul className="dictation-review-list">
        {mistakes.map((m, i) => (
          <li key={`${m.word}-${i}`} className="dictation-review-row">
            <s className="dictation-review-typed">{m.typed}</s>
            <span aria-hidden>→</span>
            <strong className="dictation-review-word">{m.word}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}
