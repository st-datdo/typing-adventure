'use client'

import { useEffect, useId, useState } from 'react'
import { updateClassroomMinAccuracy } from '@/lib/api/classrooms'

interface MinAccuracyFieldProps {
  classroomId: string
  value: number
  onSaved: (minAccuracy: number) => void
}

type Status = 'idle' | 'saving' | 'saved' | 'error'

function parseDraft(draft: string): number | null {
  if (draft.trim() === '') return null
  const value = Number(draft)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : null
}

export function MinAccuracyField({ classroomId, value, onSaved }: MinAccuracyFieldProps) {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const next = parseDraft(draft)

  useEffect(() => {
    setDraft(String(value))
  }, [value])

  const save = async () => {
    if (next === null || next === value || status === 'saving') return
    setStatus('saving')
    const res = await updateClassroomMinAccuracy(classroomId, next)
    if (res.success && res.data) {
      setStatus('saved')
      onSaved(res.data.minAccuracy)
    } else {
      setStatus('error')
      setError(res.error ?? 'Failed to save')
    }
  }

  return (
    <div className="admin-form-group">
      <label className="admin-form-label" htmlFor={id}>
        Minimum accuracy for lessons (%)
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          id={id}
          type="number"
          className="admin-input"
          min={0}
          max={100}
          step={1}
          value={draft}
          aria-describedby={`${id}-hint`}
          aria-invalid={next === null}
          onChange={(e) => {
            setDraft(e.target.value)
            setStatus('idle')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void save()
          }}
          style={{ width: 90 }}
        />
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          disabled={next === null || next === value || status === 'saving'}
          onClick={() => void save()}
        >
          Save
        </button>
        <span role="status" className="text-dim" style={{ fontSize: '0.82rem' }}>
          {status === 'saved' && 'Saved'}
          {status === 'error' && error}
        </span>
      </div>
      <p id={`${id}-hint`} className="text-dim" style={{ fontSize: '0.82rem', marginTop: 6 }}>
        Whole number from 0 to 100. Students below it are asked to retry the lesson. 0 turns it off.
      </p>
    </div>
  )
}
