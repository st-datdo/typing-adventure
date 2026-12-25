'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { useEffect, useState } from 'react'
import { checkAdminAccess, resolveAdminView, type AdminCheck } from '@/lib/admin-access'

const NAV_ITEMS = [
  { href: '/admin/dashboard', icon: '📊', label: 'Dashboard' },
  { href: '/admin/words', icon: '📝', label: 'Word Packs' },
  { href: '/admin/users', icon: '👥', label: 'Users' },
  { href: '/admin/classroom', icon: '🏫', label: 'Classroom' },
  { href: '/admin/heatmap', icon: '🔥', label: 'Heatmap' },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: session, status } = useSession()
  const userId = session?.user?.id
  const [check, setCheck] = useState<AdminCheck | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    checkAdminAccess(userId).then((result) => {
      if (!cancelled) setCheck(result)
    })
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  const view = resolveAdminView({ status, userId, check })

  if (view === 'loading') {
    return <div className="admin-loading">Loading...</div>
  }

  if (view === 'error') {
    return (
      <div className="admin-loading">
        <p style={{ marginBottom: 12 }}>Could not verify admin access.</p>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={() => {
            setCheck(null)
            setAttempt((n) => n + 1)
          }}
        >
          Try again
        </button>
        <div>
          <Link
            href="/"
            style={{ color: 'var(--color-accent)', marginTop: 12, display: 'inline-block' }}
          >
            ← Back to home
          </Link>
        </div>
      </div>
    )
  }

  if (view === 'denied') {
    return (
      <div className="admin-loading">
        <p style={{ fontSize: '2rem', marginBottom: 12 }}>🔒</p>
        <p>Access denied. Admin only.</p>
        <Link
          href="/"
          style={{ color: 'var(--color-accent)', marginTop: 12, display: 'inline-block' }}
        >
          ← Back to home
        </Link>
      </div>
    )
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <span>🎹</span>
          <span>Admin Panel</span>
        </div>
        <nav className="admin-sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`admin-nav-link ${pathname === item.href ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <Link href="/" className="admin-back-link">
            ← <span>Back to game</span>
          </Link>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  )
}
