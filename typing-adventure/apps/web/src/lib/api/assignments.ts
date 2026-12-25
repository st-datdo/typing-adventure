import type { AssignmentMode, Level } from '@typing-adventure/game-engine'
import { apiClient } from './client'

export interface StudentAssignment {
  id: string
  title: string
  gameMode: AssignmentMode
  level: Level
  lessonIndex: number | null
  deadline: string | null
  createdAt: string
  classroomName: string
}

export interface AssignmentInput {
  title: string
  gameMode: AssignmentMode
  level: Level
  lessonIndex?: number
  deadline?: string
}

export function getAssignments(page = 1, limit = 100) {
  return apiClient<StudentAssignment[]>(`/api/assignments?page=${page}&limit=${limit}`)
}

export function createAssignment(classroomId: string, input: AssignmentInput) {
  return apiClient<{ id: string }>(
    `/api/admin/classrooms/${encodeURIComponent(classroomId)}/assignments`,
    { method: 'POST', body: JSON.stringify(input) },
  )
}
