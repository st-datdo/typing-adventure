'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { Lang } from '@typing-adventure/game-engine'
import { t, tReplace, type TranslationKey } from '@typing-adventure/i18n'
import { LoadingScreen } from '@/components/ui/LoadingScreen'
import { TopBar } from '@/components/ui/TopBar'
import { getClassroomInvite, joinClassroom, type InviteProfile } from '@/lib/api/classroom-join'
import { withCallback } from '@/lib/callback-path'
import { startRequest } from '@/lib/latest-request'
import { useSettingsStore } from '@/stores/settings-store'

export type JoinError = 'invalid' | 'rateLimited' | 'login' | 'network' | 'generic'

export type JoinState =
  | { status: 'loading' }
  | { status: 'error'; error: JoinError }
  | {
      status: 'ready'
      classroomName: string
      profiles: InviteProfile[]
      selectedId: string | null
      busy: boolean
      error: JoinError | null
    }
  | {
      status: 'joined'
      classroomName: string
      profileName: string | null
      alreadyMember: boolean
      canJoinAnother: boolean
    }

const ERROR_KEYS: Record<JoinError, TranslationKey> = {
  invalid: 'joinErrInvalid',
  rateLimited: 'joinErrRateLimited',
  login: 'joinErrLogin',
  network: 'joinErrNetwork',
  generic: 'joinErrGeneric',
}

export function joinErrorOf(error: string | undefined): JoinError {
  switch (error) {
    case 'invite_not_found':
      return 'invalid'
    case 'Too many requests':
      return 'rateLimited'
    case 'Unauthorized':
      return 'login'
    case 'Network error':
      return 'network'
    default:
      return 'generic'
  }
}

const profileLabel = (lang: Lang, name: string | null) => name?.trim() || t(lang, 'joinNoName')

interface JoinClassroomCardProps {
  lang: Lang
  state: JoinState
  loginHref: string
  onSelect: (id: string) => void
  onConfirm: () => void
  onRetry: () => void
  onJoinAnother: () => void
}

export function JoinClassroomCard({
  lang,
  state,
  loginHref,
  onSelect,
  onConfirm,
  onRetry,
  onJoinAnother,
}: JoinClassroomCardProps) {
  if (state.status === 'loading') return <LoadingScreen inline lang={lang} />

  if (state.status === 'error') {
    return (
      <div className="ui-card auth-card">
        <h1 className="ui-title">{t(lang, 'joinTitle')}</h1>
        <div className="auth-error" role="alert">
          {t(lang, ERROR_KEYS[state.error])}
        </div>
        {state.error === 'login' && (
          <Link href={loginHref} className="ui-btn ui-btn--primary ui-btn--block">
            {t(lang, 'guestLogin')}
          </Link>
        )}
        {state.error !== 'login' && state.error !== 'invalid' && (
          <button type="button" className="ui-btn ui-btn--block" onClick={onRetry}>
            {t(lang, 'joinRetry')}
          </button>
        )}
      </div>
    )
  }

  if (state.status === 'joined') {
    return (
      <div className="ui-card auth-card">
        <div className="auth-mascot" aria-hidden>
          🎉
        </div>
        <p className="ui-subtitle" role="status">
          {tReplace(
            lang,
            state.alreadyMember ? 'joinDoneAlready' : 'joinDone',
            profileLabel(lang, state.profileName),
            state.classroomName,
          )}
        </p>
        <Link href="/" className="ui-btn ui-btn--primary ui-btn--block">
          {t(lang, 'joinGoHome')}
        </Link>
        {state.canJoinAnother && (
          <button type="button" className="ui-btn ui-btn--block" onClick={onJoinAnother}>
            {t(lang, 'joinAnother')}
          </button>
        )}
      </div>
    )
  }

  const { classroomName, profiles, selectedId, busy, error } = state
  const single = profiles.length === 1 ? profiles[0] : null

  const renderProfile = (profile: InviteProfile) => (
    <>
      <span aria-hidden>{profile.avatar}</span> {profileLabel(lang, profile.name)}
      {profile.joined && ` · ${t(lang, 'joinAlready')}`}
    </>
  )

  return (
    <div className="ui-card auth-card">
      <div className="auth-mascot" aria-hidden>
        🏫
      </div>
      <p className="ui-subtitle">{t(lang, 'joinTitle')}</p>
      <h1 className="ui-title">{classroomName}</h1>
      {error && (
        <div className="auth-error" role="alert">
          {t(lang, ERROR_KEYS[error])}
        </div>
      )}
      {single ? (
        <p className="child-message">{renderProfile(single)}</p>
      ) : (
        <>
          <p className="child-message">{t(lang, 'joinChoose')}</p>
          <div className="auth-form" role="group" aria-label={t(lang, 'joinChoose')}>
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className={
                  profile.id === selectedId
                    ? 'ui-btn ui-btn--primary ui-btn--block'
                    : 'ui-btn ui-btn--block'
                }
                aria-pressed={profile.id === selectedId}
                disabled={busy}
                onClick={() => onSelect(profile.id)}
              >
                {renderProfile(profile)}
              </button>
            ))}
          </div>
        </>
      )}
      <button
        type="button"
        className="ui-btn ui-btn--go ui-btn--block"
        disabled={busy || !selectedId}
        onClick={onConfirm}
      >
        {t(lang, busy ? 'joinSending' : 'joinConfirm')}
      </button>
    </div>
  )
}

export function JoinClassroom({ code }: { code: string }) {
  const lang = useSettingsStore((s) => s.lang)
  const [state, setState] = useState<JoinState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(
    () =>
      startRequest(
        (signal) => getClassroomInvite(code, signal),
        (res) => {
          if (!res.success || !res.data) {
            setState({ status: 'error', error: joinErrorOf(res.error) })
            return
          }
          const { name, profiles } = res.data
          setState({
            status: 'ready',
            classroomName: name,
            profiles,
            selectedId: profiles.length === 1 ? profiles[0].id : null,
            busy: false,
            error: null,
          })
        },
      ),
    [code, attempt],
  )

  const reload = () => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }

  const confirm = async () => {
    if (state.status !== 'ready' || state.busy) return
    const profile = state.profiles.find((p) => p.id === state.selectedId)
    if (!profile) return
    setState({ ...state, busy: true, error: null })
    const res = await joinClassroom(code, profile.id)
    if (res.success && res.data) {
      setState({
        status: 'joined',
        classroomName: state.classroomName,
        profileName: profile.name,
        alreadyMember: res.data.alreadyMember,
        canJoinAnother: state.profiles.length > 1,
      })
      return
    }
    const error = joinErrorOf(res.error)
    setState(
      error === 'invalid' || error === 'login'
        ? { status: 'error', error }
        : { ...state, busy: false, error },
    )
  }

  return (
    <div className="ui-page ui-page--narrow auth-page">
      <TopBar back={{ href: '/', label: t(lang, 'backHome').replace('← ', '') }} />
      <JoinClassroomCard
        lang={lang}
        state={state}
        loginHref={withCallback('/login', `/join/${encodeURIComponent(code)}`)}
        onSelect={(selectedId) =>
          setState((prev) => (prev.status === 'ready' ? { ...prev, selectedId } : prev))
        }
        onConfirm={confirm}
        onRetry={reload}
        onJoinAnother={reload}
      />
    </div>
  )
}
