'use client'

import { useEffect, useRef } from 'react'
import type { Lang } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'

interface ImeNoticeProps {
  lang: Lang
  onDone: () => void
}

export function ImeNotice({ lang, onDone }: ImeNoticeProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    dialogRef.current?.focus()
  }, [])

  return (
    <div className="ui-overlay">
      <div
        ref={dialogRef}
        className="ui-modal ta-modal ime-notice"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ime-notice-title"
        aria-describedby="ime-notice-body"
        tabIndex={-1}
      >
        <div className="ta-modal-head">
          <h2 id="ime-notice-title" className="ta-modal-title">
            {t(lang, 'imeNoticeTitle')}
          </h2>
        </div>
        <div className="ta-modal-body">
          <p id="ime-notice-body" className="telex-guide">
            {t(lang, 'imeNoticeBody')}
          </p>
          <ul className="break-list">
            <li>{t(lang, 'imeNoticeStepWindows')}</li>
            <li>{t(lang, 'imeNoticeStepMac')}</li>
          </ul>
          <div className="ta-modal-actions">
            <button type="button" className="ui-btn ui-btn--go" onClick={onDone}>
              {t(lang, 'imeNoticeDone')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
