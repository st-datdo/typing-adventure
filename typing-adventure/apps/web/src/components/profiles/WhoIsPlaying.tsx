'use client'

import { useCallback, useEffect, useState } from 'react'
import { signIn, signOut, useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { t, tReplace, type TranslationKey } from '@typing-adventure/i18n'
import { TopBar } from '@/components/ui/TopBar'
import { useSettingsStore } from '@/stores/settings-store'
import { clearUserLocalStores } from '@/stores/clear-user-stores'
import { getChildren, type ChildSummary } from '@/lib/api/children'
import { PicturePinPad } from './PicturePinPad'
import { ChildManager } from './ChildManager'

const ERROR_KEYS: Record<string, TranslationKey> = {
  wrong_pin: 'childErrWrongPin',
  locked: 'childErrLocked',
  no_access: 'childErrNoAccess',
}

export function WhoIsPlaying() {
  const router = useRouter()
  const lang = useSettingsStore((s) => s.lang)
  const { data: session, status } = useSession()
  const [profiles, setProfiles] = useState<ChildSummary[] | null>(null)
  const [selected, setSelected] = useState<ChildSummary | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [padKey, setPadKey] = useState(0)

  const userId = session?.user?.id ?? null
  const isParent = !!userId && !session?.user?.parentId

  const load = useCallback(() => {
    getChildren()
      .then((res) => setProfiles(res.success && res.data ? res.data : []))
      .catch(() => setProfiles([]))
  }, [])

  useEffect(() => {
    if (status === 'authenticated') load()
  }, [status, userId, load])

  const choose = (profile: ChildSummary | null) => {
    setSelected(profile)
    setError('')
    setPadKey((k) => k + 1)
  }

  const handlePin = async (pin: string) => {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const res = await signIn('child-pin', { childId: selected.id, pin, redirect: false })
      if (!res || res.error) {
        setError(t(lang, ERROR_KEYS[res?.code ?? ''] ?? 'childErrGeneric'))
        setPadKey((k) => k + 1)
        return
      }
      clearUserLocalStores()
      router.push('/')
      router.refresh()
    } catch {
      setError(t(lang, 'authConnectionError'))
      setPadKey((k) => k + 1)
    } finally {
      setBusy(false)
    }
  }

  const handleParent = () => {
    if (isParent) {
      router.push('/')
      return
    }
    signOut({ redirect: false }).then(() => {
      clearUserLocalStores()
      router.push('/login')
    })
  }

  const back = { href: '/', label: t(lang, 'backHome').replace('← ', '') }

  if (status === 'loading') {
    return (
      <div className="ui-page ui-page--narrow auth-page">
        <TopBar back={back} />
      </div>
    )
  }

  if (status !== 'authenticated') {
    return (
      <div className="ui-page ui-page--narrow auth-page">
        <TopBar back={back} />
        <div className="ui-card auth-card">
          <div className="auth-mascot" aria-hidden>
            🦉
          </div>
          <h1 className="ui-title">{t(lang, 'whoTitle')}</h1>
          <p className="ui-subtitle">{t(lang, 'whoLoginFirst')}</p>
          <Link href="/login" className="ui-btn ui-btn--primary ui-btn--block">
            {t(lang, 'whoLoginButton')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="ui-page ui-page--narrow auth-page who-page">
      <TopBar back={back} />
      <div className="ui-card auth-card">
        <h1 className="ui-title">{t(lang, 'whoTitle')}</h1>
        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}
        {selected ? (
          <div className="who-pin">
            <div className="who-avatar who-avatar--big" aria-hidden>
              {selected.avatar}
            </div>
            <p className="ui-subtitle">{tReplace(lang, 'whoPinPrompt', selected.name ?? '')}</p>
            <PicturePinPad key={padKey} lang={lang} onComplete={handlePin} disabled={busy} />
            <button type="button" className="ui-btn" onClick={() => choose(null)}>
              {t(lang, 'whoBackToList')}
            </button>
          </div>
        ) : (
          <>
            <p className="ui-subtitle">{t(lang, 'whoSubtitle')}</p>
            {profiles !== null && profiles.length === 0 && (
              <p className="child-message">{t(lang, 'whoNoChildren')}</p>
            )}
            <div className="who-grid">
              {(profiles ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="who-tile"
                  aria-current={p.id === userId ? 'true' : undefined}
                  onClick={() => choose(p)}
                >
                  <span className="who-avatar" aria-hidden>
                    {p.avatar}
                  </span>
                  <span className="who-name">{p.name}</span>
                </button>
              ))}
              <button type="button" className="who-tile who-tile--parent" onClick={handleParent}>
                <span className="who-avatar" aria-hidden>
                  🔑
                </span>
                <span className="who-name">{t(lang, 'whoParent')}</span>
              </button>
            </div>
          </>
        )}
      </div>
      {isParent && !selected && profiles !== null && (
        <ChildManager lang={lang} profiles={profiles} onChanged={load} />
      )}
    </div>
  )
}
