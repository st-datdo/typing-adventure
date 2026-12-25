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

export interface AdminWordPack extends WordPackSummary {
  description: string | null
  language: string
  words: string[]
  createdAt: string
}

export interface WordPackInput {
  name: string
  description?: string | null
  language: string
  level: string
  category?: string | null
  words: string[]
  isDefault: boolean
}

export async function listAdminWordPacks(
  page: number,
  limit: number,
): Promise<ApiResponse<AdminWordPack[]>> {
  const params = new URLSearchParams({ view: 'full', page: String(page), limit: String(limit) })
  return apiClient<AdminWordPack[]>(`/api/wordpacks?${params}`)
}

export async function createWordPack(input: WordPackInput): Promise<ApiResponse<WordPackDetail>> {
  return apiClient<WordPackDetail>('/api/wordpacks', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateWordPack(
  id: string,
  input: WordPackInput,
): Promise<ApiResponse<WordPackDetail>> {
  return apiClient<WordPackDetail>(`/api/wordpacks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}

export async function deleteWordPack(id: string): Promise<ApiResponse<{ deleted: boolean }>> {
  return apiClient<{ deleted: boolean }>(`/api/wordpacks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
