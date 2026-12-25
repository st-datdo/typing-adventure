import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'

interface ToggleFieldProps {
  id: string
  lang: Lang
  label: string
  desc: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function ToggleField({ id, lang, label, desc, checked, onChange }: ToggleFieldProps) {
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
