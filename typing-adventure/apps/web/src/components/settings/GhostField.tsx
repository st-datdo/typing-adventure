'use client'

import { t, type TranslationKey } from '@typing-adventure/i18n'
import type { GhostSource, Lang } from '@typing-adventure/game-engine'
import { ChoiceCards, type ChoiceOption } from '@/components/ui/ChoiceCards'
import { useSettingsStore } from '@/stores/settings-store'

const LABEL_ID = 'set-ghost-label'
const DESC_ID = 'set-ghost-desc'

const OPTIONS: {
  value: GhostSource
  label: TranslationKey
  icon: ChoiceOption<GhostSource>['icon']
}[] = [
  { value: 'off', label: 'ghostOff', icon: 'close' },
  { value: 'best', label: 'ghostBest', icon: 'crown' },
  { value: 'average', label: 'ghostAverage', icon: 'target' },
  { value: 'last', label: 'ghostLast', icon: 'restart' },
]

interface GhostFieldViewProps {
  lang: Lang
  value: GhostSource
  onChange: (value: GhostSource) => void
}

export function GhostFieldView({ lang, value, onChange }: GhostFieldViewProps) {
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0]
  return (
    <div className="ta-field">
      <div className="ui-label" id={LABEL_ID}>
        {t(lang, 'ghostLabel')}
      </div>
      <div className="ta-hint" id={DESC_ID}>
        {t(lang, 'ghostDesc')}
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

export function GhostField() {
  const lang = useSettingsStore((s) => s.lang)
  const value = useSettingsStore((s) => s.ghostSource)
  const setGhostSource = useSettingsStore((s) => s.setGhostSource)
  return <GhostFieldView lang={lang} value={value} onChange={setGhostSource} />
}
