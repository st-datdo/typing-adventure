'use client'

import { useEffect } from 'react'
import { useSettingsStore } from '@/stores/settings-store'

export function ThemeApplier() {
  const theme = useSettingsStore((s) => s.theme)
  const lang = useSettingsStore((s) => s.lang)
  const readableFont = useSettingsStore((s) => s.readableFont)
  const highContrast = useSettingsStore((s) => s.highContrast)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang)
  }, [lang])

  useEffect(() => {
    if (readableFont === true) document.documentElement.setAttribute('data-font', 'readable')
    else document.documentElement.removeAttribute('data-font')
  }, [readableFont])

  useEffect(() => {
    if (useSettingsStore.getState().highContrast) {
      document.documentElement.setAttribute('data-high-contrast', 'true')
    } else {
      document.documentElement.removeAttribute('data-high-contrast')
    }
  }, [highContrast])

  return null
}
