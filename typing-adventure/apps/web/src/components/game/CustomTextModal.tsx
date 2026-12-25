'use client'

import { useState } from 'react'
import { useSettingsStore } from '@/stores/settings-store'
import { getCustomTextInfo } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'

interface CustomTextModalProps {
  onStart: (text: string) => void
  onClose: () => void
}

export function CustomTextModal({ onStart, onClose }: CustomTextModalProps) {
  const [text, setText] = useState('')
  const { lang } = useSettingsStore()
  const info = getCustomTextInfo(text)

  const handleStart = () => {
    if (!info.canStart) return
    onStart(text.trim())
  }

  return (
    <div className="ui-overlay" onClick={onClose}>
      <div
        className="ui-modal ta-modal ta-modal--sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ta-modal-head">
          <h2 id="custom-title" className="ta-modal-title">
            {t(lang, 'customTitle')}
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
          <label className="ui-label" htmlFor="custom-text">
            {t(lang, 'customDesc')}
          </label>
          <textarea
            id="custom-text"
            className="ui-input ta-textarea"
            placeholder={t(lang, 'customPlaceholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <div className="ta-hint">
            {tReplace(lang, 'customCount', info.wordCount, info.charCount)}
          </div>
          <div className="ta-modal-actions">
            <button type="button" className="ui-btn" onClick={onClose}>
              {t(lang, 'customCancel')}
            </button>
            <button
              type="button"
              className="ui-btn ui-btn--go"
              onClick={handleStart}
              disabled={!info.canStart}
            >
              {t(lang, 'customStart')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
