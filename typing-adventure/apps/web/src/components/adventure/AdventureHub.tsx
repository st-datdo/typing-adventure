'use client'

import { useCallback, useMemo, useState } from 'react'
import { getCampaignViews } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import { TopBar } from '@/components/ui/TopBar'
import { Icon } from '@/components/ui/icons/Icon'
import { SceneBackdrop } from '@/components/decor/SceneBackdrop'
import { useSettingsStore } from '@/stores/settings-store'
import { useCampaignStore } from '@/stores/campaign-store'
import { AdventureMap } from './AdventureMap'
import { AdventurePlay } from './AdventurePlay'

export function AdventureHub() {
  const lang = useSettingsStore((s) => s.lang)
  const stars = useCampaignStore((s) => s.stars)
  const [playing, setPlaying] = useState<string | null>(null)
  const views = useMemo(() => getCampaignViews(stars), [stars])

  const finish = useCallback(
    (earned: number) => {
      if (playing) useCampaignStore.getState().recordStars(playing, earned)
    },
    [playing],
  )

  const index = playing === null ? -1 : views.findIndex((v) => v.stage.id === playing)

  if (index >= 0) {
    const next = views[index + 1]
    const onNext = next && next.status !== 'locked' ? () => setPlaying(next.stage.id) : undefined
    return (
      <div className="adv-root">
        <SceneBackdrop variant="game" />
        <AdventurePlay
          key={playing}
          stage={views[index].stage}
          lang={lang}
          onFinish={finish}
          onBack={() => setPlaying(null)}
          onNext={onNext}
        />
      </div>
    )
  }

  return (
    <div className="adv-root">
      <SceneBackdrop variant="hub" />
      <TopBar
        back={{ href: '/', label: t(lang, 'adventureBack') }}
        title={
          <>
            <Icon name="mountainFlag" size={28} /> {t(lang, 'adventureTitle')}
          </>
        }
      />
      <AdventureMap views={views} lang={lang} onPlay={setPlaying} />
    </div>
  )
}
