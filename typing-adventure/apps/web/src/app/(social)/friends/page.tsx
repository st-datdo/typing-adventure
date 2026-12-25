'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import {
  getFriends,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
} from '@/lib/api/friends'
import type { Friend } from '@/lib/api/friends'
import { withoutFriends, withoutRequests } from '@/lib/friend-lists'
import type { RequestLists } from '@/lib/friend-lists'
import { formatLastActive } from '@/lib/last-active'
import { useSettingsStore } from '@/stores/settings-store'
import { t, tReplace } from '@typing-adventure/i18n'
import { TopBar } from '@/components/ui/TopBar'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

type Tab = 'friends' | 'requests' | 'search'

export default function FriendsPage() {
  const lang = useSettingsStore((s) => s.lang)
  const [tab, setTab] = useState<Tab>('friends')
  const [friends, setFriends] = useState<Friend[]>([])
  const [requests, setRequests] = useState<RequestLists>({ received: [], sent: [] })
  const [loading, setLoading] = useState(true)
  const [searchEmail, setSearchEmail] = useState('')
  const [searchStatus, setSearchStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [searchError, setSearchError] = useState('')

  const friendsCall = useRef(0)
  const requestsCall = useRef(0)
  const removedFriendIds = useRef(new Set<string>())
  const handledRequestIds = useRef(new Set<string>())

  const refreshFriends = useCallback(async () => {
    const call = ++friendsCall.current
    const res = await getFriends()
    if (call !== friendsCall.current || !res.success || !res.data) return
    setFriends(withoutFriends(res.data, removedFriendIds.current))
  }, [])

  const refreshRequests = useCallback(async () => {
    const call = ++requestsCall.current
    const res = await getFriendRequests()
    if (call !== requestsCall.current || !res.success || !res.data) return
    setRequests(withoutRequests(res.data, handledRequestIds.current))
  }, [])

  useEffect(() => {
    void Promise.all([refreshFriends(), refreshRequests()]).finally(() => setLoading(false))
  }, [refreshFriends, refreshRequests])

  function dropRequest(friendshipId: string) {
    handledRequestIds.current.add(friendshipId)
    setRequests((prev) => withoutRequests(prev, handledRequestIds.current))
  }

  async function handleAccept(friendshipId: string) {
    const res = await acceptFriendRequest(friendshipId)
    if (!res.success) return
    dropRequest(friendshipId)
    void refreshFriends()
  }

  async function handleReject(friendshipId: string) {
    const res = await removeFriend(friendshipId)
    if (res.success) dropRequest(friendshipId)
  }

  async function handleRemoveFriend(friendshipId: string) {
    if (!confirm(t(lang, 'friendsRemoveConfirm'))) return
    const res = await removeFriend(friendshipId)
    if (!res.success) return
    removedFriendIds.current.add(friendshipId)
    setFriends((prev) => withoutFriends(prev, removedFriendIds.current))
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!searchEmail.trim()) return
    setSearchStatus('sending')
    setSearchError('')
    const res = await sendFriendRequest({ email: searchEmail.trim() })
    if (res.success) {
      setSearchStatus('sent')
      setSearchEmail('')
      void refreshRequests()
    } else {
      setSearchStatus('error')
      setSearchError(res.error ?? 'Error')
    }
  }

  const pendingCount = requests.received.length

  return (
    <div className="ui-page social-page">
      <TopBar
        back={{ href: '/', label: t(lang, 'backHome').replace('← ', '') }}
        title={t(lang, 'friendsTitle')}
      />

      <div className="ui-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'friends'}
          className={`ui-tab ${tab === 'friends' ? 'ui-tab--active' : ''}`}
          onClick={() => setTab('friends')}
        >
          {tReplace(lang, 'friendsTabList', friends.length)}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'requests'}
          className={`ui-tab ${tab === 'requests' ? 'ui-tab--active' : ''}`}
          onClick={() => setTab('requests')}
        >
          {t(lang, 'friendsTabRequests')} {pendingCount > 0 && `(${pendingCount})`}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'search'}
          className={`ui-tab ${tab === 'search' ? 'ui-tab--active' : ''}`}
          onClick={() => setTab('search')}
        >
          {t(lang, 'friendsTabSearch')}
        </button>
      </div>

      {loading ? (
        <div className="social-loading">
          <LoadingScreen label={t(lang, 'lbLoading')} />
        </div>
      ) : (
        <>
          {tab === 'friends' &&
            (friends.length === 0 ? (
              <div className="ui-card ui-empty">
                <span className="ui-empty-icon" aria-hidden>
                  👋
                </span>
                {t(lang, 'friendsEmpty')}
              </div>
            ) : (
              <div className="social-list">
                {friends.map((f) => (
                  <div key={f.friendshipId} className="ui-card friend-item">
                    <span className="friend-avatar">{f.avatar}</span>
                    <div className="friend-info">
                      <div className="friend-name">{f.name ?? t(lang, 'profilePlayer')}</div>
                      <div className="friend-meta">
                        {tReplace(lang, 'friendsBestWpm', f.bestWpm)} ·{' '}
                        {tReplace(lang, 'friendsGames', f.totalGames)}
                        {f.lastPlayDate && (
                          <>
                            {' '}
                            ·{' '}
                            {tReplace(
                              lang,
                              'friendsLastActive',
                              formatLastActive(lang, f.lastPlayDate, new Date()),
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="friend-actions">
                      <Link href={`/profile/${f.id}`} className="ui-btn ui-btn--sm">
                        {t(lang, 'friendsView')}
                      </Link>
                      <button
                        type="button"
                        className="ui-btn ui-btn--danger ui-btn--sm social-btn-danger"
                        onClick={() => handleRemoveFriend(f.friendshipId)}
                      >
                        {t(lang, 'friendsRemove')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {tab === 'requests' && (
            <>
              {requests.received.length > 0 && (
                <section>
                  <h2 className="ui-section-title">
                    {tReplace(lang, 'friendsReceived', requests.received.length)}
                  </h2>
                  <div className="social-list">
                    {requests.received.map((r) => (
                      <div key={r.friendshipId} className="ui-card friend-item">
                        <span className="friend-avatar">{r.user.avatar}</span>
                        <div className="friend-info">
                          <div className="friend-name">
                            {r.user.name?.trim() || t(lang, 'profilePlayer')}
                          </div>
                        </div>
                        <div className="friend-actions">
                          <button
                            type="button"
                            className="ui-btn ui-btn--go ui-btn--sm social-btn-go"
                            onClick={() => handleAccept(r.friendshipId)}
                          >
                            {t(lang, 'friendsAccept')}
                          </button>
                          <button
                            type="button"
                            className="ui-btn ui-btn--danger ui-btn--sm social-btn-danger"
                            onClick={() => handleReject(r.friendshipId)}
                          >
                            {t(lang, 'friendsReject')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {requests.sent.length > 0 && (
                <section>
                  <h2 className="ui-section-title">
                    {tReplace(lang, 'friendsSent', requests.sent.length)}
                  </h2>
                  <div className="social-list">
                    {requests.sent.map((r) => (
                      <div key={r.friendshipId} className="ui-card friend-item">
                        <span className="friend-avatar">{r.user.avatar}</span>
                        <div className="friend-info">
                          <div className="friend-name">
                            {r.user.name?.trim() || t(lang, 'profilePlayer')}
                          </div>
                          <div className="friend-meta">{t(lang, 'friendsWaiting')}</div>
                        </div>
                        <div className="friend-actions">
                          <button
                            type="button"
                            className="ui-btn ui-btn--sm"
                            onClick={() => handleReject(r.friendshipId)}
                          >
                            {t(lang, 'friendsCancel')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {requests.received.length === 0 && requests.sent.length === 0 && (
                <div className="ui-card ui-empty">
                  <span className="ui-empty-icon" aria-hidden>
                    📬
                  </span>
                  {t(lang, 'friendsNoRequests')}
                </div>
              )}
            </>
          )}

          {tab === 'search' && (
            <div className="ui-card">
              <form onSubmit={handleSearch} className="social-search">
                <input
                  className="ui-input"
                  type="email"
                  placeholder={t(lang, 'friendsSearchPlaceholder')}
                  aria-label={t(lang, 'friendsSearchPlaceholder')}
                  value={searchEmail}
                  onChange={(e) => {
                    setSearchEmail(e.target.value)
                    setSearchStatus('idle')
                  }}
                />
                <button
                  className="ui-btn ui-btn--primary ui-btn--block"
                  type="submit"
                  disabled={searchStatus === 'sending' || !searchEmail.trim()}
                >
                  {searchStatus === 'sending'
                    ? t(lang, 'friendsSearchSending')
                    : t(lang, 'friendsSearchBtn')}
                </button>
              </form>

              {searchStatus === 'sent' && (
                <p className="social-note social-note--ok" role="status">
                  {t(lang, 'friendsSearchSent')}
                </p>
              )}

              {searchStatus === 'error' && (
                <p className="social-note social-note--err" role="alert">
                  {searchError}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
