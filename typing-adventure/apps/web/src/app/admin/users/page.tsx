'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { apiClient } from '@/lib/api/client'
import { startRequest } from '@/lib/latest-request'

const limit = 20
const SEARCH_DELAY_MS = 300

interface AdminUser {
  id: string
  email: string
  name: string | null
  avatar: string
  role: 'USER' | 'ADMIN'
  createdAt: string
  records: {
    bestWpm: Record<string, number>
    totalGames: number
  } | null
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState({ search: '', page: 1 })
  const { page } = query

  const applySearch = () => setQuery({ search, page: 1 })
  const changePage = (step: number) => setQuery((q) => ({ ...q, page: q.page + step }))

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(query.page), limit: String(limit) })
    if (query.search) params.set('search', query.search)
    return startRequest(
      (signal) => apiClient<AdminUser[]>(`/api/admin/users?${params}`, { signal }),
      (res) => {
        if (res.success && res.data) {
          setUsers(res.data)
          setTotal(res.meta?.total ?? 0)
        }
        setLoading(false)
      },
    )
  }, [query])

  useEffect(() => {
    if (search === query.search) return
    const timer = setTimeout(() => setQuery({ search, page: 1 }), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [search, query.search])

  const toggleRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'ADMIN' ? 'USER' : 'ADMIN'
    if (!confirm(`Change role to ${newRole}?`)) return
    await apiClient(`/api/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify({ role: newRole }),
    })
    setQuery((q) => ({ ...q }))
  }

  const getBestWpm = (records: AdminUser['records']): number => {
    if (!records?.bestWpm) return 0
    const wpm = records.bestWpm
    return Math.max(wpm.easy ?? 0, wpm.medium ?? 0, wpm.hard ?? 0)
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div>
      <h1 className="admin-page-title">👥 Users</h1>

      <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <input
          className="admin-input"
          style={{ flex: 1 }}
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') applySearch()
          }}
        />
        <button className="admin-btn admin-btn-primary" onClick={applySearch}>
          Search
        </button>
      </div>

      <div className="admin-table-wrap">
        <div className="admin-table-header">
          <span className="admin-table-title">{total} users</span>
        </div>

        {loading ? (
          <div className="admin-loading">Loading...</div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Best WPM</th>
                <th>Games</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <span style={{ marginRight: 6 }}>{user.avatar}</span>
                    <span style={{ fontWeight: 600 }}>{user.name ?? '—'}</span>
                  </td>
                  <td style={{ fontSize: '0.82rem', color: 'var(--color-text-dim)' }}>
                    {user.email}
                  </td>
                  <td>
                    <span
                      className={`admin-badge ${user.role === 'ADMIN' ? 'admin-badge-admin' : 'admin-badge-user'}`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td>{getBestWpm(user.records)}</td>
                  <td>{user.records?.totalGames ?? 0}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--color-text-dim)' }}>
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link href={`/profile/${user.id}`} className="admin-btn admin-btn-sm">
                        👁️
                      </Link>
                      <button
                        className={`admin-btn admin-btn-sm ${user.role === 'ADMIN' ? 'admin-btn-danger' : ''}`}
                        onClick={() => toggleRole(user.id, user.role)}
                      >
                        {user.role === 'ADMIN' ? '⬇️ Demote' : '⬆️ Promote'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <div className="admin-pagination">
            <button
              className="admin-btn admin-btn-sm"
              disabled={loading || page <= 1}
              onClick={() => changePage(-1)}
            >
              ← Prev
            </button>
            <span>
              Page {page}/{totalPages}
            </span>
            <button
              className="admin-btn admin-btn-sm"
              disabled={loading || page >= totalPages}
              onClick={() => changePage(1)}
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
