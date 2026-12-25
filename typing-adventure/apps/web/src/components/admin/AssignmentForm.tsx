'use client'

import { useId, useState } from 'react'
import { ASSIGNMENT_MODES, LEVELS, getLessonGroups } from '@typing-adventure/game-engine'
import type { AssignmentMode, Lang, Level } from '@typing-adventure/game-engine'
import { t } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import { createAssignment, type AssignmentInput } from '@/lib/api/assignments'
import { plainLabel } from '@/lib/kr/plain-label'
import { lessonGroupLabel, lessonLabel } from '@/lib/lesson-label'
import { levelLabel } from '@/lib/level-label'

export interface AssignmentFormValues {
  title: string
  gameMode: AssignmentMode
  level: Level
  lessonIndex: number
  deadline: string
}

export const EMPTY_ASSIGNMENT: AssignmentFormValues = {
  title: '',
  gameMode: 'classic',
  level: 'easy',
  lessonIndex: 0,
  deadline: '',
}

const MODE_LABELS: Record<AssignmentMode, TranslationKey> = {
  classic: 'modeClassic',
  lesson: 'modeLesson',
  timeAttack: 'modeTimeAttack',
  challenge: 'modeChallenge',
}

export function toAssignmentInput(values: AssignmentFormValues): AssignmentInput {
  const { title, gameMode, level, lessonIndex, deadline } = values
  return {
    title,
    gameMode,
    level,
    ...(gameMode === 'lesson' && { lessonIndex }),
    ...(deadline && { deadline }),
  }
}

interface AssignmentFieldsProps {
  idPrefix: string
  values: AssignmentFormValues
  onChange: (values: AssignmentFormValues) => void
  lang: Lang
}

export function AssignmentFields({ idPrefix, values, onChange, lang }: AssignmentFieldsProps) {
  return (
    <>
      <div className="admin-form-group">
        <label className="admin-form-label" htmlFor={`${idPrefix}-title`}>
          {t(lang, 'assignFormName')}
        </label>
        <input
          id={`${idPrefix}-title`}
          className="admin-input"
          style={{ width: '100%' }}
          maxLength={200}
          placeholder={t(lang, 'assignFormNameHint')}
          value={values.title}
          onChange={(e) => onChange({ ...values, title: e.target.value })}
        />
      </div>
      <div className="admin-form-row">
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor={`${idPrefix}-mode`}>
            {plainLabel(t(lang, 'lblGameMode'))}
          </label>
          <select
            id={`${idPrefix}-mode`}
            className="admin-select"
            style={{ width: '100%' }}
            value={values.gameMode}
            onChange={(e) => onChange({ ...values, gameMode: e.target.value as AssignmentMode })}
          >
            {ASSIGNMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {plainLabel(t(lang, MODE_LABELS[mode]))}
              </option>
            ))}
          </select>
        </div>
        {values.gameMode === 'lesson' && (
          <div className="admin-form-group">
            <label className="admin-form-label" htmlFor={`${idPrefix}-lesson`}>
              {plainLabel(t(lang, 'lblLessonPick'))}
            </label>
            <select
              id={`${idPrefix}-lesson`}
              className="admin-select"
              style={{ width: '100%' }}
              value={values.lessonIndex}
              onChange={(e) => onChange({ ...values, lessonIndex: Number(e.target.value) })}
            >
              {getLessonGroups().map((group) => (
                <optgroup key={group.id} label={lessonGroupLabel(group.id, lang)}>
                  {group.lessons.map(({ index, lesson }) => (
                    <option key={lesson.id} value={index}>
                      {lessonLabel(lesson, lang)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor={`${idPrefix}-level`}>
            {plainLabel(t(lang, 'lblLevelPick'))}
          </label>
          <select
            id={`${idPrefix}-level`}
            className="admin-select"
            style={{ width: '100%' }}
            value={values.level}
            onChange={(e) => onChange({ ...values, level: e.target.value as Level })}
          >
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {plainLabel(levelLabel(lang, level))}
              </option>
            ))}
          </select>
        </div>
        <div className="admin-form-group">
          <label className="admin-form-label" htmlFor={`${idPrefix}-deadline`}>
            {t(lang, 'assignFormDeadline')}
          </label>
          <input
            id={`${idPrefix}-deadline`}
            type="date"
            className="admin-input"
            style={{ width: '100%' }}
            value={values.deadline}
            onChange={(e) => onChange({ ...values, deadline: e.target.value })}
          />
        </div>
      </div>
    </>
  )
}

interface AssignmentFormProps {
  classroomId: string
  lang: Lang
  onCreated: () => void
}

export function AssignmentForm({ classroomId, lang, onCreated }: AssignmentFormProps) {
  const id = useId()
  const [values, setValues] = useState(EMPTY_ASSIGNMENT)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (saving || !values.title.trim()) return
    setSaving(true)
    setError(null)
    const res = await createAssignment(classroomId, toAssignmentInput(values))
    setSaving(false)
    if (res.success) onCreated()
    else setError(res.error ?? '')
  }

  return (
    <div className="chart-card" style={{ marginBottom: 20, padding: 20 }}>
      <AssignmentFields idPrefix={id} values={values} onChange={setValues} lang={lang} />
      {error !== null && (
        <div
          role="alert"
          style={{ color: 'var(--color-wrong)', fontSize: '0.82rem', marginBottom: 12 }}
        >
          {t(lang, 'assignFormFailed')} {error}
        </div>
      )}
      <button
        type="button"
        className="admin-btn admin-btn-primary"
        onClick={() => void submit()}
        disabled={saving || !values.title.trim()}
      >
        {t(lang, 'assignFormSubmit')}
      </button>
    </div>
  )
}
