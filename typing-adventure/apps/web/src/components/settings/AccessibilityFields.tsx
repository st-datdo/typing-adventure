'use client'

import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'

const GROUP_ID = 'set-a11y-label'
const FONT_LABEL_ID = 'set-readable-font-label'
const FONT_DESC_ID = 'set-readable-font-desc'

interface AccessibilityFieldsViewProps {
  lang: Lang
  readableFont: boolean
  onReadableFontChange: (value: boolean) => void
}

export function AccessibilityFieldsView({
  lang,
  readableFont,
  onReadableFontChange,
}: AccessibilityFieldsViewProps) {
  return (
    <div className="ta-field" role="group" aria-labelledby={GROUP_ID}>
      <h3 className="ui-label" id={GROUP_ID}>
        {t(lang, 'a11yLabel')}
      </h3>
      <div className="ui-label" id={FONT_LABEL_ID}>
        {t(lang, 'readableFontLabel')}
      </div>
      <div className="ta-hint" id={FONT_DESC_ID}>
        {t(lang, 'readableFontDesc')}
      </div>
      <label className="ta-toggle">
        <input
          type="checkbox"
          aria-labelledby={FONT_LABEL_ID}
          aria-describedby={FONT_DESC_ID}
          checked={readableFont}
          onChange={(e) => onReadableFontChange(e.target.checked)}
        />
        <span className="ta-toggle-track">
          <span className="ta-toggle-thumb" />
        </span>
        <span className="ta-toggle-label">
          {readableFont ? t(lang, 'toggleOn') : t(lang, 'toggleOff')}
        </span>
      </label>
    </div>
  )
}

export function AccessibilityFields() {
  const lang = useSettingsStore((s) => s.lang)
  const readableFont = useSettingsStore((s) => s.readableFont)
  const setReadableFont = useSettingsStore((s) => s.setReadableFont)
  return (
    <AccessibilityFieldsView
      lang={lang}
      readableFont={readableFont}
      onReadableFontChange={setReadableFont}
    />
  )
}
