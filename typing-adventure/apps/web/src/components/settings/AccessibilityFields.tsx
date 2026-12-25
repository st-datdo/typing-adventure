'use client'

import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'

const GROUP_ID = 'set-a11y-label'

interface ToggleFieldProps {
  id: string
  lang: Lang
  label: string
  desc: string
  checked: boolean
  onChange: (value: boolean) => void
}

function ToggleField({ id, lang, label, desc, checked, onChange }: ToggleFieldProps) {
  return (
    <div>
      <div className="ui-label" id={`${id}-label`}>
        {label}
      </div>
      <div className="ta-hint" id={`${id}-desc`}>
        {desc}
      </div>
      <label className="ta-toggle">
        <input
          type="checkbox"
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-desc`}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="ta-toggle-track">
          <span className="ta-toggle-thumb" />
        </span>
        <span className="ta-toggle-label">
          {checked ? t(lang, 'toggleOn') : t(lang, 'toggleOff')}
        </span>
      </label>
    </div>
  )
}

interface AccessibilityFieldsViewProps {
  lang: Lang
  readableFont: boolean
  onReadableFontChange: (value: boolean) => void
  highContrast: boolean
  onHighContrastChange: (value: boolean) => void
}

export function AccessibilityFieldsView({
  lang,
  readableFont,
  onReadableFontChange,
  highContrast,
  onHighContrastChange,
}: AccessibilityFieldsViewProps) {
  return (
    <div className="ta-field" role="group" aria-labelledby={GROUP_ID}>
      <h3 className="ui-label" id={GROUP_ID}>
        {t(lang, 'a11yLabel')}
      </h3>
      <div className="flex flex-col gap-4">
        <ToggleField
          id="set-readable-font"
          lang={lang}
          label={t(lang, 'readableFontLabel')}
          desc={t(lang, 'readableFontDesc')}
          checked={readableFont}
          onChange={onReadableFontChange}
        />
        <ToggleField
          id="set-high-contrast"
          lang={lang}
          label={t(lang, 'highContrastLabel')}
          desc={t(lang, 'highContrastDesc')}
          checked={highContrast}
          onChange={onHighContrastChange}
        />
      </div>
    </div>
  )
}

export function AccessibilityFields() {
  const lang = useSettingsStore((s) => s.lang)
  const readableFont = useSettingsStore((s) => s.readableFont)
  const setReadableFont = useSettingsStore((s) => s.setReadableFont)
  const highContrast = useSettingsStore((s) => s.highContrast)
  const setHighContrast = useSettingsStore((s) => s.setHighContrast)
  return (
    <AccessibilityFieldsView
      lang={lang}
      readableFont={readableFont}
      onReadableFontChange={setReadableFont}
      highContrast={highContrast}
      onHighContrastChange={setHighContrast}
    />
  )
}
