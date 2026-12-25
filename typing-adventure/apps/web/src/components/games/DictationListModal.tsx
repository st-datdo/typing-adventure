'use client'

import { useState } from 'react'
import { DICTATION_MAX_WORDS, parseDictationWords } from '@typing-adventure/game-engine'
import type { Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'

interface DictationListModalProps {
  lang: Lang
  initialText?: string
  onSave: (words: string[]) => void
  onClose: () => void
}

export function DictationListModal({
  lang,
  initialText = '',
  onSave,
  onClose,
}: DictationListModalProps) {
  const [text, setText] = useState(initialText)
  const words = parseDictationWords(text)
  const noValidWords = text.trim() !== '' && words.length === 0

  return (
    <div className="ui-overlay" onClick={onClose}>
      <div
        className="ui-modal ta-modal ta-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dictation-list-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ta-modal-head">
          <h2 id="dictation-list-title" className="ta-modal-title">
            {t(lang, 'gameDictationListTitle')}
          </h2>
          <button
            type="button"
            className="ui-chip"
            aria-label={t(lang, 'navClose')}
            title={t(lang, 'navClose')}
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <div className="ta-modal-body">
          <label className="ui-label" htmlFor="dictation-list-text">
            {tReplace(lang, 'gameDictationListDesc', DICTATION_MAX_WORDS)}
          </label>
          <textarea
            id="dictation-list-text"
            className="ui-input ta-textarea"
            placeholder={t(lang, 'gameDictationListPlaceholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <div className="ta-hint" role="status">
            {tReplace(lang, 'gameDictationListCounter', words.length, DICTATION_MAX_WORDS)}
          </div>
          {noValidWords && (
            <p className="dictation-warn" role="alert">
              ⚠️ {t(lang, 'gameDictationListEmpty')}
            </p>
          )}
          <div className="ta-modal-actions">
            <button type="button" className="ui-btn" onClick={onClose}>
              {t(lang, 'customCancel')}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn--go"
              onClick={() => onSave(words)}
              disabled={words.length === 0}
            >
              {t(lang, 'gameDictationListSave')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
