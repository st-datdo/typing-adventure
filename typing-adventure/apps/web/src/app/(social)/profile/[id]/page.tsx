'use client'

import { useState, useEffect, use } from 'react'
import { useSession } from 'next-auth/react'
import { apiClient } from '@/lib/api/client'
import { sendFriendRequest, getFriends } from '@/lib/api/friends'
import { ACHIEVEMENTS } from '@typing-adventure/game-engine'
import { useSettingsStore } from '@/stores/settings-store'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { LevelRecords } from '@/components/social/LevelRecords'
import { RaceHistory } from '@/components/social/RaceHistory'
import { TopBar } from '@/components/ui/TopBar'
import { LoadingScreen } from '@/components/ui/LoadingScreen'

interface PublicRecords {
  bestWpm: Record<string, number>
  bestAccuracy: Record<string, number>
  bestScore: Record<string, number>
  totalGames: number
  totalWords: number
}

interface LimitedProfile {
  id: string
  name: string | null
  avatar: string
  records: PublicRecords | null
  achievements: Array<{ achievementId: string }>
  limited: true
}

interface FullProfile {
  id: string
  name: string | null
  avatar: string
  createdAt: string
  records: (PublicRecords & { dayStreak: number; maxDayStreak: number }) | null
  achievements: Array<{
    achievementId: string
    unlockedAt: string
  }>
  raceResults: Array<{
    wpm: number
    accuracy: number
    position: number
    finishTime: number | null
    createdAt: string
    room: {
      code: string
      level: string
      maxPlayers: number
      _count: { results: number }
    }
  }>
  limited: false
}

type ProfileData = LimitedProfile | FullProfile

interface RecentSession {
  wpm: number
  accuracy: number
  score: number
  level: string
  gameMode: string
  createdAt: string
}

export default function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: session } = useSession()
  const lang = useSettingsStore((s) => s.lang)
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [recentGames, setRecentGames] = useState<RecentSession[]>([])
  const [loading, setLoading] = useState(true)
  const [friendStatus, setFriendStatus] = useState<'none' | 'pending' | 'friends' | 'self'>('none')
  const [addingFriend, setAddingFriend] = useState(false)

  const currentUserId = session?.user ? (session.user as { id: string }).id : null

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        // Fetch public profile
        const res = await apiClient<ProfileData>(`/api/users/${id}`)
        if (res.success && res.data) {
          setProfile(res.data)
        }

        let games: RecentSession[] = []
        if (res.success && res.data && !res.data.limited) {
          const gamesRes = await apiClient<RecentSession[]>(`/api/users/${id}/sessions?limit=20`)
          games = (gamesRes.success && gamesRes.data) || []
        }
        setRecentGames(games)

        // Check friendship status (only if logged in and viewing someone else)
        if (currentUserId && currentUserId !== id) {
          const friendsRes = await getFriends()
          if (friendsRes.success && friendsRes.data) {
            const isFriend = friendsRes.data.some((f) => f.id === id)
            if (isFriend) {
              setFriendStatus('friends')
            } else {
              // Check pending requests too
              const reqRes = await apiClient<{
                received: Array<{ user: { id: string } }>
                sent: Array<{ user: { id: string } }>
              }>('/api/friends/requests')
              if (reqRes.success && reqRes.data) {
                const hasPending =
                  reqRes.data.sent.some((r) => r.user.id === id) ||
                  reqRes.data.received.some((r) => r.user.id === id)
                setFriendStatus(hasPending ? 'pending' : 'none')
              }
            }
          }
        } else if (currentUserId === id) {
          setFriendStatus('self')
        }
      } catch {
        // ignore
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id, currentUserId])

  async function handleAddFriend() {
    setAddingFriend(true)
    const res = await sendFriendRequest({ receiverId: id })
    if (res.success) {
      setFriendStatus('pending')
    }
    setAddingFriend(false)
  }

  if (loading) {
    return <LoadingScreen label={t(lang, 'lbLoading')} />
  }

  if (!profile) {
    return (
      <div className="ui-page social-page">
        <TopBar
          back={{ href: '/', label: t(lang, 'backHome').replace('← ', '') }}
          title={t(lang, 'profileTitle')}
        />
        <div className="ui-card ui-empty">
          <span className="ui-empty-icon" aria-hidden>
            🙅
          </span>
          {t(lang, 'profileNotFound')}
        </div>
      </div>
    )
  }

  const records = profile.records
  const fullProfile = profile.limited ? null : profile
  const unlockedIds = new Set(profile.achievements.map((a) => a.achievementId))
  const unlockedAchievements = ACHIEVEMENTS.filter((a) => unlockedIds.has(a.id))

  const maxWpm = records
    ? Math.max(records.bestWpm.easy ?? 0, records.bestWpm.medium ?? 0, records.bestWpm.hard ?? 0)
    : 0

  const maxAcc = records
    ? Math.max(
        records.bestAccuracy.easy ?? 0,
        records.bestAccuracy.medium ?? 0,
        records.bestAccuracy.hard ?? 0,
      )
    : 0

  const maxChartWpm = Math.max(1, ...recentGames.map((g) => g.wpm))

  return (
    <div className="ui-page social-page">
      <TopBar
        back={{ href: '/leaderboard', label: t(lang, 'backLeaderboard').replace('← ', '') }}
        title={t(lang, 'profileTitle')}
      />

      <div className="ui-card profile-card">
        <div className="profile-avatar-lg">{profile.avatar}</div>
        <div className="profile-name-lg">{profile.name ?? t(lang, 'profilePlayer')}</div>
        {fullProfile ? (
          <div className="profile-joined">
            {tReplace(
              lang,
              'profileJoined',
              new Date(fullProfile.createdAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US'),
            )}
          </div>
        ) : (
          <div className="profile-joined">{t(lang, 'profileLimitedNote')}</div>
        )}
        {friendStatus === 'none' && currentUserId && (
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            onClick={handleAddFriend}
            disabled={addingFriend}
          >
            {addingFriend ? '⏳' : t(lang, 'profileAddFriend')}
          </button>
        )}
        {friendStatus === 'pending' && (
          <span className="profile-joined">{t(lang, 'profilePendingSent')}</span>
        )}
        {friendStatus === 'friends' && (
          <span className="profile-joined">{t(lang, 'profileIsFriend')}</span>
        )}
      </div>

      <div className="profile-stats">
        <div className="ui-card profile-stat">
          <span className="profile-stat-value lb-wpm">{maxWpm}</span>
          <span className="profile-stat-label">{t(lang, 'profileBestWpm')}</span>
        </div>
        <div className="ui-card profile-stat">
          <span className="profile-stat-value lb-accuracy">{maxAcc}%</span>
          <span className="profile-stat-label">{t(lang, 'profileBestAcc')}</span>
        </div>
        <div className="ui-card profile-stat">
          <span className="profile-stat-value">{records?.totalGames ?? 0}</span>
          <span className="profile-stat-label">{t(lang, 'profileTotalGames')}</span>
        </div>
        <div className="ui-card profile-stat">
          <span className="profile-stat-value">{records?.totalWords ?? 0}</span>
          <span className="profile-stat-label">{t(lang, 'profileTotalWords')}</span>
        </div>
        {fullProfile && (
          <>
            <div className="ui-card profile-stat">
              <span className="profile-stat-value profile-stat-value--streak">
                {fullProfile.records?.maxDayStreak ?? 0}
              </span>
              <span className="profile-stat-label">{t(lang, 'profileMaxStreak')}</span>
            </div>
            <div className="ui-card profile-stat">
              <span className="profile-stat-value profile-stat-value--today">
                {fullProfile.records?.dayStreak ?? 0}
              </span>
              <span className="profile-stat-label">{t(lang, 'profileCurrentStreak')}</span>
            </div>
          </>
        )}
      </div>

      {records && <LevelRecords lang={lang} bestWpm={records.bestWpm} />}

      {fullProfile && recentGames.length > 0 && (
        <section className="ui-card profile-section">
          <h2 className="ui-section-title">{t(lang, 'profileRecentGames')}</h2>
          <div className="ui-card--inset profile-chart">
            {recentGames
              .slice()
              .reverse()
              .map((g, i) => (
                <div
                  key={i}
                  className="profile-chart-bar"
                  title={`WPM: ${g.wpm} | ${t(lang, 'lblAccuracy')}: ${g.accuracy}%`}
                  style={{ height: Math.max(4, (g.wpm / maxChartWpm) * 72) }}
                />
              ))}
          </div>
        </section>
      )}

      {unlockedAchievements.length > 0 && (
        <section className="ui-card profile-section">
          <h2 className="ui-section-title">
            {tReplace(
              lang,
              'profileAchievements',
              unlockedAchievements.length,
              ACHIEVEMENTS.length,
            )}
          </h2>
          <div className="profile-achievements">
            {unlockedAchievements.map((a) => (
              <div key={a.id} className="profile-ach" title={t(lang, a.descKey as TranslationKey)}>
                <span className="profile-ach-icon">{a.icon}</span>
                <span>{t(lang, a.nameKey as TranslationKey)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {fullProfile && <RaceHistory lang={lang} results={fullProfile.raceResults ?? []} />}
    </div>
  )
}
