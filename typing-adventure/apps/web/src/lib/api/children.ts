import { apiClient } from './client'

export interface ChildSummary {
  id: string
  name: string | null
  avatar: string
}

export function getChildren() {
  return apiClient<ChildSummary[]>('/api/children')
}

export function createChild(data: { name: string; avatar: string; pin: string }) {
  return apiClient<ChildSummary>('/api/children', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export function resetChildPin(childId: string, data: { pin: string; password?: string }) {
  return apiClient<{ id: string }>(`/api/children/${encodeURIComponent(childId)}/pin`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}
