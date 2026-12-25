import { LESSONS, isLockedByGoal, isModeAllowed } from '@typing-adventure/game-engine'
import type { AgeGroup, AssignmentMode, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import type { TranslationKey } from '@typing-adventure/i18n'
import type { StudentAssignment } from '@/lib/api/assignments'
import { formatDeadline, isOverdue } from '@/lib/assignment-deadline'
import { lessonLabel } from '@/lib/lesson-label'
import { levelLabel } from '@/lib/level-label'

const MODE_LABELS: Record<AssignmentMode, TranslationKey> = {
  classic: 'modeClassic',
  lesson: 'modeLesson',
  timeAttack: 'modeTimeAttack',
  challenge: 'modeChallenge',
}

interface AssignmentFieldProps {
  assignments: StudentAssignment[]
  loadFailed: boolean
  ageGroup: AgeGroup | null
  lockGamesUntilGoal: boolean
  goalMet: boolean
  lang: Lang
  now: Date
  onStart: (assignment: StudentAssignment) => void
}

export function AssignmentField({
  assignments,
  loadFailed,
  ageGroup,
  lockGamesUntilGoal,
  goalMet,
  lang,
  now,
  onStart,
}: AssignmentFieldProps) {
  if (assignments.length === 0 && !loadFailed) return null

  const lockReason = (mode: AssignmentMode): TranslationKey | null => {
    if (!isModeAllowed(ageGroup, mode)) return 'assignLockedAge'
    if (isLockedByGoal(mode, lockGamesUntilGoal, goalMet)) return 'assignLockedGoal'
    return null
  }

  return (
    <div className="side-nav-field">
      <span className="ui-label" id="nav-assign-label">
        {t(lang, 'assignHeading')}
      </span>
      {loadFailed && (
        <div className="ta-hint" role="status">
          {t(lang, 'assignLoadFailed')}
        </div>
      )}
      {assignments.length > 0 && (
        <ul className="assign-list" aria-labelledby="nav-assign-label">
          {assignments.map((a) => {
            const locked = lockReason(a.gameMode)
            const reasonId = `nav-assign-lock-${a.id}`
            const lesson =
              a.gameMode === 'lesson' ? (LESSONS[a.lessonIndex ?? 0] ?? LESSONS[0]) : null
            return (
              <li key={a.id}>
                <button
                  type="button"
                  className="assign-item"
                  disabled={locked !== null}
                  aria-describedby={locked ? reasonId : undefined}
                  onClick={() => onStart(a)}
                >
                  <span className="assign-title">{a.title}</span>
                  <span className="assign-meta">{a.classroomName}</span>
                  <span className="assign-meta">
                    {t(lang, MODE_LABELS[a.gameMode])}
                    {lesson && `: ${lessonLabel(lesson, lang)}`} · {levelLabel(lang, a.level)}
                  </span>
                  <span className="assign-meta">
                    {a.deadline
                      ? tReplace(lang, 'assignDeadline', formatDeadline(a.deadline, lang))
                      : t(lang, 'assignNoDeadline')}
                    {isOverdue(a.deadline, now) && (
                      <span className="assign-late">{t(lang, 'assignOverdue')}</span>
                    )}
                  </span>
                </button>
                {locked && (
                  <div className="ta-hint" id={reasonId}>
                    {t(lang, locked)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
