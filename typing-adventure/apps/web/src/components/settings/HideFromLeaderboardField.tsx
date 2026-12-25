'use client'

import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'

const LABEL_ID = 'set-hide-leaderboard-label'
const DESC_ID = 'set-hide-leaderboard-desc'
const LOGIN_ID = 'set-hide-leaderboard-login'

interface HideFromLeaderboardFieldViewProps {
  lang: Lang
  value: boolean
  isLoggedIn: boolean
  onChange: (value: boolean) => void
}

export function HideFromLeaderboardFieldView({
  lang,
  value,
  isLoggedIn,
  onChange,
}: HideFromLeaderboardFieldViewProps) {
  const checked = isLoggedIn && value
  return (
    <div className="ta-field">
      <div className="ui-label" id={LABEL_ID}>
        {t(lang, 'hideLeaderboardLabel')}
      </div>
      <div className="ta-hint" id={DESC_ID}>
        {t(lang, 'hideLeaderboardDesc')}
      </div>
      {!isLoggedIn && (
        <div className="ta-hint" id={LOGIN_ID}>
          {t(lang, 'hideLeaderboardLogin')}
        </div>
      )}
      <label
        className="ta-toggle"
        style={isLoggedIn ? undefined : { opacity: 0.55, cursor: 'not-allowed' }}
      >
        <input
          type="checkbox"
          aria-labelledby={LABEL_ID}
          aria-describedby={isLoggedIn ? DESC_ID : `${DESC_ID} ${LOGIN_ID}`}
          checked={checked}
          disabled={!isLoggedIn}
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

export function HideFromLeaderboardField() {
  const lang = useSettingsStore((s) => s.lang)
  const value = useSettingsStore((s) => s.hideFromLeaderboard)
  const isLoggedIn = useSettingsStore((s) => s._isLoggedIn)
  const setHideFromLeaderboard = useSettingsStore((s) => s.setHideFromLeaderboard)
  return (
    <HideFromLeaderboardFieldView
      lang={lang}
      value={value}
      isLoggedIn={isLoggedIn}
      onChange={setHideFromLeaderboard}
    />
  )
}
