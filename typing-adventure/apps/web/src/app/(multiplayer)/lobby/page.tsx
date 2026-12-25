'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { t, tReplace, type TranslationKey } from '@typing-adventure/i18n'
import { useMultiplayer } from '@/hooks/useMultiplayer'
import { useSettingsStore } from '@/stores/settings-store'
import { TopBar } from '@/components/ui/TopBar'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

type Tab = 'menu' | 'create' | 'join'

const LEVELS: { id: string; emoji: string; labelKey: TranslationKey }[] = [
  { id: 'easy', emoji: '🐣', labelKey: 'adaptLvEasy' },
  { id: 'medium', emoji: '🐥', labelKey: 'adaptLvMedium' },
  { id: 'hard', emoji: '🦅', labelKey: 'adaptLvHard' },
]

export default function LobbyPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { state, connect, createRoom, joinRoom, setReady, leaveRoom, userId } = useMultiplayer()
  const lang = useSettingsStore((s) => s.lang)
  const [tab, setTab] = useState<Tab>('menu')
  const [level, setLevel] = useState('easy')
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)

  // Connect socket on mount (no-op if already connected)
  useEffect(() => {
    if (session?.user) {
      connect()
    }
  }, [session, connect])

  // Navigate to race when countdown starts
  useEffect(() => {
    if (state.roomId && state.status === 'COUNTDOWN') {
      router.push(`/race/${state.roomId}`)
    }
  }, [state.status, state.roomId, router])

  const handleCreate = useCallback(() => {
    createRoom(level)
  }, [createRoom, level])

  const handleJoin = useCallback(() => {
    if (code.length >= 4) {
      joinRoom(code)
    }
  }, [joinRoom, code])

  const handleCopyCode = useCallback(() => {
    if (state.code) {
      navigator.clipboard.writeText(state.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [state.code])

  if (status === 'loading') {
    return <LoadingScreen icon="🏁" lang={lang} />
  }

  if (!session?.user) {
    return (
      <div className="ui-page ui-page--narrow">
        <TopBar back={{ href: '/', label: t(lang, 'mpBack') }} title={`🏁 ${t(lang, 'mpTitle')}`} />
        <div className="ui-card mp-center">
          <span className="mp-hero-emoji" aria-hidden>
            🏎️
          </span>
          <p className="ui-subtitle">{t(lang, 'mpLoginPrompt')}</p>
          <Link href="/login" className="ui-btn ui-btn--go ui-btn--lg ui-btn--block">
            {t(lang, 'guestLogin')}
          </Link>
        </div>
      </div>
    )
  }

  // In a room — show waiting room
  if (state.roomId) {
    return (
      <div className="ui-page ui-page--narrow">
        <TopBar
          back={{ onClick: leaveRoom, label: t(lang, 'mpLeaveRoom') }}
          title={`🏁 ${t(lang, 'mpRoomTitle')}`}
        />

        <div className="mp-room-code-wrap">
          <span className="mp-room-code-label">{t(lang, 'mpRoomCode')}</span>
          <span className="mp-room-code">{state.code}</span>
          <button className="ui-btn ui-btn--sm" onClick={handleCopyCode}>
            {copied ? `✅ ${t(lang, 'mpCopied')}` : `📋 ${t(lang, 'mpCopy')}`}
          </button>
        </div>

        <section className="ui-card">
          <h2 className="ui-section-title">
            {tReplace(lang, 'mpPlayers', state.players.length, 4)}
          </h2>
          <div className="mp-player-list">
            {state.players.map((p) => (
              <div
                key={p.userId}
                className={`mp-player-card ${p.ready ? 'mp-player-ready' : ''} ${p.disconnected ? 'mp-player-dc' : ''} ${p.userId === userId ? 'mp-player-me' : ''}`}
              >
                <span className="mp-player-avatar">{p.avatar}</span>
                <span className="mp-player-name">
                  {p.name}
                  {p.userId === userId && ` ${t(lang, 'lbYou')}`}
                  {p.isHost && <span className="mp-host-badge">👑</span>}
                </span>
                <span className="mp-player-status">
                  {p.disconnected
                    ? `⚠️ ${t(lang, 'mpDisconnected')}`
                    : p.ready
                      ? `✅ ${t(lang, 'mpPlayerReady')}`
                      : `⏳ ${t(lang, 'mpPlayerWaiting')}`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <p className="mp-hint">
          {t(lang, state.players.length >= 2 ? 'mpHintReady' : 'mpHintShare')}
        </p>

        <div className="mp-actions">
          <button className="ui-btn ui-btn--go ui-btn--lg" onClick={setReady}>
            ✋ {t(lang, 'mpReadyButton')}
          </button>
          <button className="ui-btn ui-btn--danger" onClick={leaveRoom}>
            🚪 {t(lang, 'mpLeaveRoom')}
          </button>
        </div>

        {state.error && (
          <p className="mp-error" role="alert">
            {state.error}
          </p>
        )}
      </div>
    )
  }

  // Main menu
  return (
    <div className="ui-page ui-page--narrow mp-lobby">
      <TopBar
        back={
          tab === 'menu'
            ? { href: '/', label: t(lang, 'mpBackToGame') }
            : { onClick: () => setTab('menu'), label: t(lang, 'mpBack') }
        }
        title={`🏁 ${t(lang, 'mpTitle')}`}
        subtitle={t(lang, 'mpSubtitle')}
      />

      {!state.connected && (
        <p className="mp-status" role="status">
          <span className="mp-status-dot" aria-hidden />
          {t(lang, 'mpConnecting')}
        </p>
      )}

      {state.error && (
        <p className="mp-error" role="alert">
          {state.error}
        </p>
      )}

      {tab === 'menu' && (
        <div className="mp-menu">
          <button
            className="mp-menu-btn mp-menu-btn--create"
            onClick={() => setTab('create')}
            disabled={!state.connected}
          >
            <span className="mp-menu-icon">🏠</span>
            <span className="mp-menu-label">{t(lang, 'mpCreateRoom')}</span>
            <span className="mp-menu-desc">{t(lang, 'mpCreateRoomDesc')}</span>
          </button>
          <button
            className="mp-menu-btn mp-menu-btn--join"
            onClick={() => setTab('join')}
            disabled={!state.connected}
          >
            <span className="mp-menu-icon">🚪</span>
            <span className="mp-menu-label">{t(lang, 'mpJoinRoom')}</span>
            <span className="mp-menu-desc">{t(lang, 'mpJoinRoomDesc')}</span>
          </button>
        </div>
      )}

      {tab === 'create' && (
        <section className="ui-card mp-form">
          <h2 className="ui-section-title">{t(lang, 'mpPickLevel')}</h2>
          <div className="mp-level-pick" role="radiogroup">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                role="radio"
                aria-checked={level === l.id}
                className={`mp-level-btn ${level === l.id ? 'mp-level-btn--active' : ''}`}
                onClick={() => setLevel(l.id)}
              >
                <span className="mp-level-emoji" aria-hidden>
                  {l.emoji}
                </span>
                {t(lang, l.labelKey)}
              </button>
            ))}
          </div>
          <button className="ui-btn ui-btn--go ui-btn--lg ui-btn--block" onClick={handleCreate}>
            🏠 {t(lang, 'mpCreateRoom')}
          </button>
        </section>
      )}

      {tab === 'join' && (
        <section className="ui-card mp-form">
          <h2 className="ui-section-title">{t(lang, 'mpEnterCode')}</h2>
          <input
            className="ui-input mp-code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
            placeholder={t(lang, 'mpCodePlaceholder')}
            maxLength={6}
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
          />
          <button
            className="ui-btn ui-btn--go ui-btn--lg ui-btn--block"
            onClick={handleJoin}
            disabled={code.length < 4}
          >
            🚪 {t(lang, 'mpJoin')}
          </button>
        </section>
      )}
    </div>
  )
}
