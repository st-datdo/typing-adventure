'use client'

import type { Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'

const STRETCHES: TranslationKey[] = ['breakStretch1', 'breakStretch2', 'breakStretch3']

interface BreakReminderViewProps {
  lang: Lang
  minutes: number
  onDone: () => void
}

export function BreakReminderView({ lang, minutes, onDone }: BreakReminderViewProps) {
  return (
    <div
      className="ui-modal ta-modal break-reminder"
      role="dialog"
      aria-modal="true"
      aria-labelledby="break-title"
    >
      <div className="ta-modal-head">
        <h2 id="break-title" className="ta-modal-title">
          {tReplace(lang, 'breakTitle', minutes)}
        </h2>
      </div>
      <div className="ta-modal-body">
        <ol className="break-list">
          {STRETCHES.map((key) => (
            <li key={key}>{t(lang, key)}</li>
          ))}
        </ol>
        <div className="ta-modal-actions">
          <button type="button" className="ui-btn ui-btn--go" onClick={onDone} autoFocus>
            {t(lang, 'breakDone')}
          </button>
        </div>
      </div>
    </div>
  )
}
