'use client'

import { useEffect, useState } from 'react'
import { t, tReplace } from '@typing-adventure/i18n'
import { TYPING_TEST_SECONDS } from '@typing-adventure/game-engine'
import { startCountdown } from '@/lib/countdown-timer'
import { useSettingsStore } from '@/stores/settings-store'
import { useTypingTestStore } from '@/stores/typing-test-store'

interface TypingTestClockProps {
  startTime: number | null
}

export function TypingTestClock({ startTime }: TypingTestClockProps) {
  const lang = useSettingsStore((s) => s.lang)
  const [secondsLeft, setSecondsLeft] = useState(TYPING_TEST_SECONDS)

  useEffect(() => {
    if (startTime === null) return
    return startCountdown({
      startTime,
      seconds: TYPING_TEST_SECONDS,
      onSecond: setSecondsLeft,
      onTimeUp: () => useTypingTestStore.getState().finish(Date.now()),
    })
  }, [startTime])

  return (
    <div className="typing-test__timer" aria-live="polite">
      {startTime === null ? t(lang, 'ttPressToStart') : tReplace(lang, 'ttTimeLeft', secondsLeft)}
    </div>
  )
}
