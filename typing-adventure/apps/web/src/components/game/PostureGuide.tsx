'use client'

import type { Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'

const CHECKLIST: TranslationKey[] = [
  'postureFeet',
  'postureBack',
  'postureShoulders',
  'postureHomeKeys',
]

interface PostureGuideViewProps {
  lang: Lang
  onDone: () => void
}

export function PostureGuideView({ lang, onDone }: PostureGuideViewProps) {
  return (
    <div
      className="ui-modal ta-modal posture-guide"
      role="dialog"
      aria-modal="true"
      aria-labelledby="posture-title"
    >
      <div className="ta-modal-head">
        <h2 id="posture-title" className="ta-modal-title">
          {t(lang, 'postureTitle')}
        </h2>
      </div>
      <div className="ta-modal-body">
        <ol className="posture-list">
          {CHECKLIST.map((key) => (
            <li key={key}>{t(lang, key)}</li>
          ))}
        </ol>
        <div className="posture-keys" aria-hidden="true">
          <kbd className="intro-key home-bump">F</kbd>
          <kbd className="intro-key home-bump">J</kbd>
        </div>
        <div className="ta-modal-actions">
          <button type="button" className="ui-btn ui-btn--go" onClick={onDone} autoFocus>
            {t(lang, 'postureDone')}
          </button>
        </div>
      </div>
    </div>
  )
}
