'use client'

import { useEffect, useState } from 'react'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { TYPING_TEST_SECONDS } from '@typing-adventure/game-engine'
import type { Lang, Level, TestTier, TypingTestBest } from '@typing-adventure/game-engine'
import { TopBar } from '@/components/ui/TopBar'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { useSettingsStore } from '@/stores/settings-store'
import { useTypingTestStore } from '@/stores/typing-test-store'

export const LEVEL_LABEL: Record<Level, TranslationKey> = {
  easy: 'lvEasy',
  medium: 'lvMedium',
  hard: 'lvHard',
}

export const TIER_LABEL: Record<TestTier, TranslationKey> = {
  gold: 'ttTierGold',
  silver: 'ttTierSilver',
  bronze: 'ttTierBronze',
}

interface CertificateViewProps {
  lang: Lang
  name: string
  avatar: string
  level: Level
  best: TypingTestBest | null
  onPrint?: () => void
}

export function CertificateView({
  lang,
  name,
  avatar,
  level,
  best,
  onPrint,
}: CertificateViewProps) {
  if (!best) {
    return (
      <div className="certificate-empty ui-card">
        <p>{t(lang, 'ttNoCert')}</p>
      </div>
    )
  }

  const displayName = name.trim() || t(lang, 'ttDefaultName')

  return (
    <div className="certificate-wrap">
      <article className={`certificate certificate--${best.tier}`}>
        <div className="certificate__avatar" data-field="avatar">
          {avatar}
        </div>
        <h1 className="certificate__title">{t(lang, 'ttCertTitle')}</h1>
        <p className="certificate__presented">{t(lang, 'ttCertPresented')}</p>
        <p className="certificate__name" data-field="name">
          {displayName}
        </p>
        <p className="certificate__for">{tReplace(lang, 'ttCertFor', TYPING_TEST_SECONDS)}</p>
        <p className="certificate__tier" data-field="tier">
          {t(lang, TIER_LABEL[best.tier])}
        </p>
        <dl className="certificate__stats">
          <div>
            <dt>{t(lang, 'ttLevel')}</dt>
            <dd data-field="level">{t(lang, LEVEL_LABEL[level])}</dd>
          </div>
          <div>
            <dt>{t(lang, 'ttNetWpm')}</dt>
            <dd data-field="netWpm">{best.netWpm}</dd>
          </div>
          <div>
            <dt>{t(lang, 'ttAccuracy')}</dt>
            <dd data-field="accuracy">{best.accuracy}%</dd>
          </div>
          <div>
            <dt>{t(lang, 'ttDate')}</dt>
            <dd data-field="date">{best.date}</dd>
          </div>
        </dl>
      </article>
      <button type="button" className="ui-btn ui-btn--primary certificate-print" onClick={onPrint}>
        {t(lang, 'ttPrint')}
      </button>
    </div>
  )
}

function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    const stores = [useSettingsStore.persist, useTypingTestStore.persist]
    const check = () => setHydrated(stores.every((s) => s.hasHydrated()))
    check()
    const unsubs = stores.map((s) => s.onFinishHydration(check))
    return () => unsubs.forEach((u) => u())
  }, [])
  return hydrated
}

export function Certificate({ level }: { level: Level }) {
  const hydrated = useHydrated()
  const lang = useSettingsStore((s) => s.lang)
  const name = useSettingsStore((s) => s.playerName)
  const avatar = useSettingsStore((s) => s.playerAvatar)
  const best = useTypingTestStore((s) => s.bests[level] ?? null)

  if (!hydrated) return <LoadingScreen icon="📜" />

  return (
    <div className="certificate-page">
      <div className="certificate-topbar">
        <TopBar
          back={{ href: '/typing-test', label: t(lang, 'ttBackTest') }}
          title={t(lang, 'ttCertTitle')}
        />
      </div>
      <CertificateView
        lang={lang}
        name={name}
        avatar={avatar}
        level={level}
        best={best}
        onPrint={() => window.print()}
      />
    </div>
  )
}
