'use client'

import { useState } from 'react'
import Link from 'next/link'
import { t, type TranslationKey } from '@typing-adventure/i18n'
import type { Lang } from '@typing-adventure/game-engine'
import { CHILD_AVATARS, MAX_CHILDREN } from '@/lib/child-profile'
import { createChild, resetChildPin, type ChildSummary } from '@/lib/api/children'
import { PicturePinPad } from './PicturePinPad'

interface ChildManagerProps {
  lang: Lang
  profiles: ChildSummary[]
  onChanged: () => void
}

type PinStage = 'first' | 'confirm' | 'done'

const RESET_ERROR_KEYS: Record<string, TranslationKey> = {
  'Wrong password': 'childErrPassword',
  'Too many requests': 'authRateLimited',
}

function AddChildForm({ lang, onChanged }: { lang: Lang; onChanged: () => void }) {
  const [name, setName] = useState('')
  const [avatar, setAvatar] = useState<string>(CHILD_AVATARS[0])
  const [stage, setStage] = useState<PinStage>('first')
  const [firstPin, setFirstPin] = useState('')
  const [pin, setPin] = useState('')
  const [padKey, setPadKey] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const restartPin = () => {
    setStage('first')
    setFirstPin('')
    setPin('')
    setPadKey((k) => k + 1)
  }

  const handlePin = (value: string) => {
    setError('')
    if (stage === 'first') {
      setFirstPin(value)
      setStage('confirm')
      setPadKey((k) => k + 1)
      return
    }
    if (value === firstPin) {
      setPin(value)
      setStage('done')
      return
    }
    setError(t(lang, 'childPinMismatch'))
    restartPin()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || stage !== 'done') return
    setBusy(true)
    setError('')
    setMessage('')
    const res = await createChild({ name: name.trim(), avatar, pin })
    setBusy(false)
    if (!res.success) {
      setError(t(lang, 'childErrGeneric'))
      return
    }
    setMessage(t(lang, 'childAdded'))
    setName('')
    restartPin()
    onChanged()
  }

  return (
    <form className="auth-form child-form" onSubmit={handleSubmit}>
      <h3 className="child-form-title">{t(lang, 'childAddTitle')}</h3>
      {error && <div className="auth-error">{error}</div>}
      {message && (
        <div className="child-message" role="status">
          {message}
        </div>
      )}
      <label className="ui-label">
        {t(lang, 'childName')}
        <input
          className="ui-input"
          value={name}
          maxLength={30}
          required
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="ui-label" role="group" aria-label={t(lang, 'childAvatar')}>
        {t(lang, 'childAvatar')}
        <div className="avatar-picker">
          {CHILD_AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              className={`avatar-option${a === avatar ? ' avatar-option--selected' : ''}`}
              aria-pressed={a === avatar}
              onClick={() => setAvatar(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="child-pin-step">
        <p className="child-pin-label">
          {t(lang, stage === 'confirm' ? 'childPinConfirm' : 'childPinNew')}
        </p>
        {stage === 'done' ? (
          <button type="button" className="ui-btn" onClick={restartPin}>
            {t(lang, 'childPinChange')}
          </button>
        ) : (
          <PicturePinPad key={padKey} lang={lang} onComplete={handlePin} />
        )}
      </div>
      <button
        type="submit"
        className="ui-btn ui-btn--primary ui-btn--block"
        disabled={busy || stage !== 'done' || !name.trim()}
      >
        {t(lang, 'childAddButton')}
      </button>
    </form>
  )
}

function ResetPinForm({ lang, profiles }: { lang: Lang; profiles: ChildSummary[] }) {
  const [childId, setChildId] = useState(profiles[0]?.id ?? '')
  const [pin, setPin] = useState('')
  const [password, setPassword] = useState('')
  const [padKey, setPadKey] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!childId || !pin) return
    setBusy(true)
    setError('')
    setMessage('')
    const res = await resetChildPin(childId, { pin, password: password || undefined })
    setBusy(false)
    setPin('')
    setPassword('')
    setPadKey((k) => k + 1)
    if (!res.success) {
      setError(t(lang, RESET_ERROR_KEYS[res.error ?? ''] ?? 'childErrGeneric'))
      return
    }
    setMessage(t(lang, 'childPinResetDone'))
  }

  return (
    <form className="auth-form child-form" onSubmit={handleSubmit}>
      <h3 className="child-form-title">{t(lang, 'childPinResetTitle')}</h3>
      {error && <div className="auth-error">{error}</div>}
      {message && (
        <div className="child-message" role="status">
          {message}
        </div>
      )}
      <label className="ui-label">
        {t(lang, 'childPinResetFor')}
        <select className="ui-input" value={childId} onChange={(e) => setChildId(e.target.value)}>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.avatar} {p.name ?? ''}
            </option>
          ))}
        </select>
      </label>
      <div className="child-pin-step">
        <p className="child-pin-label">{t(lang, 'childPinNew')}</p>
        <PicturePinPad key={padKey} lang={lang} onComplete={setPin} />
      </div>
      <label className="ui-label">
        {t(lang, 'childParentPassword')}
        <input
          type="password"
          className="ui-input"
          value={password}
          autoComplete="current-password"
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button
        type="submit"
        className="ui-btn ui-btn--primary ui-btn--block"
        disabled={busy || !pin || !childId}
      >
        {t(lang, 'childPinResetButton')}
      </button>
    </form>
  )
}

export function ChildManager({ lang, profiles, onChanged }: ChildManagerProps) {
  return (
    <section className="ui-card child-manager" aria-label={t(lang, 'childManageTitle')}>
      <h2 className="ui-title">{t(lang, 'childManageTitle')}</h2>
      {profiles.length > 0 && (
        <div>
          <h3 className="ui-section-title">{t(lang, 'reportChildren')}</h3>
          <div className="report-links">
            {profiles.map((p) => (
              <Link
                key={p.id}
                href={`/report?student=${encodeURIComponent(p.id)}`}
                className="ui-btn ui-btn--sm"
              >
                {`${p.avatar} ${p.name ?? ''}`}
              </Link>
            ))}
          </div>
        </div>
      )}
      {profiles.length >= MAX_CHILDREN ? (
        <p className="child-message">{t(lang, 'childMaxReached')}</p>
      ) : (
        <AddChildForm lang={lang} onChanged={onChanged} />
      )}
      {profiles.length > 0 && <ResetPinForm lang={lang} profiles={profiles} />}
    </section>
  )
}
