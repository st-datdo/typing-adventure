import { apiClient } from './client'

export interface AccuracyGoal {
  minAccuracy: number
}

export function updateClassroomMinAccuracy(classroomId: string, minAccuracy: number) {
  return apiClient<AccuracyGoal>(`/api/admin/classrooms/${encodeURIComponent(classroomId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ minAccuracy }),
  })
}

export function getAccuracyGoal() {
  return apiClient<AccuracyGoal>('/api/users/me/accuracy-goal')
}
