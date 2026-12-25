import { moderateWords } from '@typing-adventure/game-engine'
import { createWordPack, updateWordPack, type WordPackInput } from '@/lib/api/wordpacks'

const MAX_LISTED_WORDS = 10

export interface WordPackFormData {
  name: string
  description: string
  language: string
  level: string
  category: string
  words: string
  isDefault: boolean
}

export type SaveWordPackResult =
  | { ok: true }
  | { ok: false; error: string; rejectedWords: string | null }

export const EMPTY_WORD_PACK_FORM: WordPackFormData = {
  name: '',
  description: '',
  language: 'en',
  level: 'easy',
  category: '',
  words: '',
  isDefault: false,
}

export function splitWords(text: string): string[] {
  return text
    .split(/[,\n\r]+/)
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean)
}

export function toWordPackInput(form: WordPackFormData, editing: boolean): WordPackInput {
  const blank = editing ? null : undefined
  return {
    name: form.name,
    description: form.description.trim() || blank,
    language: form.language,
    level: form.level,
    category: form.category.trim() || blank,
    words: splitWords(form.words),
    isDefault: form.isDefault,
  }
}

export function describeRejectedWords(words: readonly string[]): string | null {
  const refused = moderateWords(words).rejected.filter(({ reason }) => reason !== 'duplicate')
  const unique = [...new Set(refused.map(({ word }) => word))]
  if (unique.length === 0) return null
  const listed = unique.slice(0, MAX_LISTED_WORDS).join(', ')
  const remaining = unique.length - MAX_LISTED_WORDS
  return remaining > 0 ? `${listed} and ${remaining} more` : listed
}

export async function saveWordPackForm(
  form: WordPackFormData,
  editId: string | null,
): Promise<SaveWordPackResult> {
  const input = toWordPackInput(form, editId !== null)
  const res = editId ? await updateWordPack(editId, input) : await createWordPack(input)
  if (res.success) return { ok: true }
  return {
    ok: false,
    error: res.error ?? 'Failed to save word pack',
    rejectedWords: describeRejectedWords(input.words),
  }
}
