'use client'

import { useEffect, useRef, useState } from 'react'
import { getWordPack, getWordPacks, type WordPackSummary } from '@/lib/api/wordpacks'
import {
  createWordPackListLoader,
  createWordPackPicker,
  hasTypedSince,
} from '@/lib/word-pack-loader'
import { useGameStore } from '@/stores/game-store'

interface WordPackMenuOptions {
  open: boolean
  selectedWordPackId: string | null
  onWordPackChange: (packId: string | null, words: string[] | undefined) => void
}

export function useWordPackMenu({
  open,
  selectedWordPackId,
  onWordPackChange,
}: WordPackMenuOptions) {
  const [listLoader] = useState(() => createWordPackListLoader(() => getWordPacks()))
  const [picker] = useState(() => createWordPackPicker(getWordPack))
  const [wordPacks, setWordPacks] = useState<WordPackSummary[]>([])
  const [pendingPackId, setPendingPackId] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const onChangeRef = useRef(onWordPackChange)

  useEffect(() => {
    onChangeRef.current = onWordPackChange
  }, [onWordPackChange])

  useEffect(() => {
    if (!open) return
    let active = true
    void listLoader.load().then((packs) => {
      if (active && packs) setWordPacks(packs)
    })
    return () => {
      active = false
    }
  }, [open, listLoader])

  useEffect(() => () => picker.cancel(), [picker])

  const selectPack = async (value: string) => {
    const packId = value === 'default' ? null : value
    setLoadFailed(false)

    if (packId === null || packId === selectedWordPackId) {
      picker.cancel()
      setPendingPackId(null)
      if (packId !== selectedWordPackId) onChangeRef.current(null, undefined)
      return
    }

    setPendingPackId(packId)
    const before = useGameStore.getState().gameState
    const picked = await picker.pick(packId)
    if (picked.status === 'stale') return

    setPendingPackId(null)
    if (picked.status === 'failed') {
      setLoadFailed(true)
      return
    }
    if (hasTypedSince(before, useGameStore.getState().gameState)) return
    onChangeRef.current(packId, picked.words)
  }

  return { wordPacks, pendingPackId, loadFailed, selectPack }
}
