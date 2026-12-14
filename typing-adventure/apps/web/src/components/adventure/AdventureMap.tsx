'use client'

import { CAMPAIGN_CHAPTERS } from '@typing-adventure/game-engine'
import type { CampaignStageView, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { Stars } from '@/components/games/Stars'

interface AdventureMapProps {
  views: CampaignStageView[]
  lang: Lang
  onPlay: (stageId: string) => void
}

function stageLabel(view: CampaignStageView, lang: Lang): string {
  const { stage } = view
  if (stage.titleKey) return t(lang, stage.titleKey as TranslationKey)
  return tReplace(lang, 'advNewKeys', stage.newKeysLabel)
}

export function AdventureMap({ views, lang, onPlay }: AdventureMapProps) {
  return (
    <div className="adv-map">
      {CAMPAIGN_CHAPTERS.map((chapter) => {
        const chapterViews = views.filter((v) => v.stage.chapter === chapter.id)
        const done = chapterViews.filter((v) => v.status === 'done').length
        return (
          <section
            key={chapter.id}
            className={`adv-region adv-region--${chapter.id}`}
            data-chapter={chapter.id}
          >
            <header className="adv-region-head">
              <span className="adv-region-emoji" aria-hidden="true">
                {chapter.emoji}
              </span>
              <h2 className="adv-region-title">{t(lang, chapter.titleKey as TranslationKey)}</h2>
              <span className="adv-region-progress">
                {tReplace(lang, 'advProgress', done, chapterViews.length)}
              </span>
            </header>
            <ol className="adv-path">
              {chapterViews.map((view) => {
                const locked = view.status === 'locked'
                const story = view.stage.story !== undefined
                const label = stageLabel(view, lang)
                return (
                  <li key={view.stage.id} className="adv-path-item">
                    <button
                      type="button"
                      className={`adv-stage adv-stage--${view.status}${story ? ' adv-stage--story' : ''}`}
                      disabled={locked}
                      aria-label={locked ? `${label} (${t(lang, 'advLocked')})` : label}
                      onClick={() => onPlay(view.stage.id)}
                    >
                      <span className="adv-stage-badge" aria-hidden="true">
                        {locked ? '🔒' : story ? '📖' : view.stage.newKeysLabel}
                      </span>
                      <span className="adv-stage-label">
                        {story ? label : view.stage.newKeysLabel}
                      </span>
                      {!locked && <Stars n={view.stars} size="sm" />}
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
    </div>
  )
}
