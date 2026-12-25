import { t } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import type { VoiceStatus } from '@/lib/audio/speech-engine'
import { ToggleField } from './ToggleField'

interface ReadGuideFieldViewProps {
  lang: Lang
  checked: boolean
  voiceStatus: VoiceStatus
  onChange: (value: boolean) => void
}

export function ReadGuideFieldView({
  lang,
  checked,
  voiceStatus,
  onChange,
}: ReadGuideFieldViewProps) {
  return (
    <div>
      <ToggleField
        id="set-read-guide"
        lang={lang}
        label={t(lang, 'readGuideLabel')}
        desc={t(lang, 'readGuideDesc')}
        checked={checked}
        onChange={onChange}
      />
      {voiceStatus !== 'ready' && (
        <p className="ta-hint" role="status">
          {t(lang, voiceStatus === 'missing' ? 'readGuideMissing' : 'readGuideUnsupported')}
        </p>
      )}
    </div>
  )
}
