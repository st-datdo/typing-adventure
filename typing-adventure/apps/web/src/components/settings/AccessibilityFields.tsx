'use client'

import type { ReactNode } from 'react'
import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { useVoiceStatus } from '@/hooks/useVoiceStatus'
import { useSettingsStore } from '@/stores/settings-store'
import { ReadGuideFieldView } from './ReadGuideField'
import { ToggleField } from './ToggleField'

const GROUP_ID = 'set-a11y-label'

interface AccessibilityFieldsViewProps {
  lang: Lang
  readableFont: boolean
  onReadableFontChange: (value: boolean) => void
  highContrast: boolean
  onHighContrastChange: (value: boolean) => void
  children?: ReactNode
}

export function AccessibilityFieldsView({
  lang,
  readableFont,
  onReadableFontChange,
  highContrast,
  onHighContrastChange,
  children,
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
        {children}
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
  const readGuide = useSettingsStore((s) => s.readGuide)
  const setReadGuide = useSettingsStore((s) => s.setReadGuide)
  const voiceStatus = useVoiceStatus(lang)
  return (
    <AccessibilityFieldsView
      lang={lang}
      readableFont={readableFont}
      onReadableFontChange={setReadableFont}
      highContrast={highContrast}
      onHighContrastChange={setHighContrast}
    >
      <ReadGuideFieldView
        lang={lang}
        checked={readGuide}
        voiceStatus={voiceStatus}
        onChange={setReadGuide}
      />
    </AccessibilityFieldsView>
  )
}
