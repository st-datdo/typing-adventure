'use client'

import { t, type TranslationKey } from '@typing-adventure/i18n'
import type { ErrorMode, Lang } from '@typing-adventure/game-engine'
import { ChoiceCards, type ChoiceOption } from '@/components/ui/ChoiceCards'
import { useSettingsStore } from '@/stores/settings-store'

const LABEL_ID = 'set-error-mode-label'
const DESC_ID = 'set-error-mode-desc'

const OPTIONS: {
  value: ErrorMode
  label: TranslationKey
  icon: ChoiceOption<ErrorMode>['icon']
}[] = [
  { value: 'block', label: 'errorModeBlock', icon: 'shield' },
  { value: 'fix1', label: 'errorModeFix1', icon: 'pencil' },
  { value: 'fix2', label: 'errorModeFix2', icon: 'pencil' },
  { value: 'fix3', label: 'errorModeFix3', icon: 'pencil' },
  { value: 'free', label: 'errorModeFree', icon: 'rocket' },
]

interface ErrorModeFieldViewProps {
  lang: Lang
  value: ErrorMode
  onChange: (value: ErrorMode) => void
}

export function ErrorModeFieldView({ lang, value, onChange }: ErrorModeFieldViewProps) {
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0]
  return (
    <div className="ta-field">
      <div className="ui-label" id={LABEL_ID}>
        {t(lang, 'errorModeLabel')}
      </div>
      <div className="ta-hint" id={DESC_ID}>
        {t(lang, 'errorModeDesc')}
      </div>
      <ChoiceCards
        labelId={LABEL_ID}
        describedBy={DESC_ID}
        columns={2}
        value={current.value}
        onChange={onChange}
        options={OPTIONS.map((o) => ({ value: o.value, label: t(lang, o.label), icon: o.icon }))}
      />
    </div>
  )
}

export function ErrorModeField() {
  const lang = useSettingsStore((s) => s.lang)
  const value = useSettingsStore((s) => s.errorMode)
  const setErrorMode = useSettingsStore((s) => s.setErrorMode)
  return <ErrorModeFieldView lang={lang} value={value} onChange={setErrorMode} />
}
