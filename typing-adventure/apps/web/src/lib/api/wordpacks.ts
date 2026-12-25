import { apiClient, type ApiResponse } from './client'

export interface WordPackSummary {
  id: string
  name: string
  level: string
  category: string | null
  isDefault: boolean
  wordCount: number
}

export interface WordPackDetail extends Omit<WordPackSummary, 'wordCount'> {
  words: string[]
}

export async function getWordPacks(level?: string): Promise<ApiResponse<WordPackSummary[]>> {
  const params = new URLSearchParams({ view: 'summary', limit: '100' })
  if (level) params.set('level', level)
  return apiClient<WordPackSummary[]>(`/api/wordpacks?${params}`)
}

export async function getWordPack(id: string): Promise<ApiResponse<WordPackDetail>> {
  return apiClient<WordPackDetail>(`/api/wordpacks/${encodeURIComponent(id)}`)
}
