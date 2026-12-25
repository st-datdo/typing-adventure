'use client'

import { useEffect, useMemo, useState } from 'react'
import { LESSONS, getLessonIntro } from '@typing-adventure/game-engine'
import type { IntroStep, Lang } from '@typing-adventure/game-engine'
import { t, tReplace } from '@typing-adventure/i18n'
import { HandGuideView, FINGER_LABEL_KEYS } from './HandGuide'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { lessonLabel } from '@/lib/lesson-label'

const STEP_MS = 900

interface LessonIntroViewProps {
  lang: Lang
  title: string
  newKeys: string[]
  step: IntroStep | null
  minAccuracy?: number
  onStart?: () => void
}

export function LessonIntroView({
  lang,
  title,
  newKeys,
  step,
  minAccuracy = 0,
  onStart,
}: LessonIntroViewProps) {
  const caption =
    step && step.finger
      ? tReplace(
          lang,
          'introFingerKey',
          t(lang, FINGER_LABEL_KEYS[step.finger]),
          step.key.toUpperCase(),
        )
      : ''

  return (
    <div
      className="ui-modal ta-modal lesson-intro"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-intro-title"
    >
      <div className="ta-modal-head">
        <h2 id="lesson-intro-title" className="ta-modal-title">
          {title}
        </h2>
      </div>
      <div className="ta-modal-body">
        {newKeys.length > 0 ? (
          <>
            <p className="ta-hint">{t(lang, 'introNewKeys')}</p>
            <div className="intro-keys">
              {newKeys.map((k) => (
                <kbd
                  key={k}
                  data-key={k}
                  className={`intro-key${step?.key === k ? ' intro-key--active' : ''}`}
                >
                  {k.toUpperCase()}
                </kbd>
              ))}
            </div>
            <HandGuideView expected={step?.key ?? null} lang={lang} fingerGuide />
            <p className="intro-caption" aria-live="polite">
              {caption}
            </p>
          </>
        ) : (
          <p className="intro-review">{t(lang, 'introReview')}</p>
        )}
        {minAccuracy > 0 && (
          <p className="intro-goal">{tReplace(lang, 'introAccuracyGoal', minAccuracy)}</p>
        )}
        {onStart && (
          <div className="ta-modal-actions">
            <button
              type="button"
              className="ui-btn ui-btn--go intro-start"
              onClick={onStart}
              autoFocus
            >
              {t(lang, 'introStart')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

interface LessonIntroProps {
  lang: Lang
  lessonIndex: number
  minAccuracy?: number
  onStart: () => void
}

export function LessonIntro({ lang, lessonIndex, minAccuracy, onStart }: LessonIntroProps) {
  const intro = useMemo(() => getLessonIntro(lessonIndex), [lessonIndex])
  const reducedMotion = usePrefersReducedMotion()
  const [stepIndex, setStepIndex] = useState(0)

  useEffect(() => {
    setStepIndex(0)
    if (reducedMotion || intro.demo.length < 2) return
    const id = setInterval(() => {
      setStepIndex((i) => (i + 1) % intro.demo.length)
    }, STEP_MS)
    return () => clearInterval(id)
  }, [intro, reducedMotion])

  return (
    <div className="ui-overlay">
      <LessonIntroView
        lang={lang}
        title={lessonLabel(LESSONS[lessonIndex] ?? LESSONS[0], lang)}
        newKeys={intro.newKeys}
        step={intro.demo[stepIndex] ?? null}
        minAccuracy={minAccuracy}
        onStart={onStart}
      />
    </div>
  )
}
