import { apiClient } from './client'

export interface InviteProfile {
  id: string
  name: string | null
  avatar: string
  joined: boolean
}

export interface ClassroomInvite {
  name: string
  profiles: InviteProfile[]
}

const invitePath = (code: string) => `/api/classrooms/join/${encodeURIComponent(code)}`

export function getClassroomInvite(code: string, signal?: AbortSignal) {
  return apiClient<ClassroomInvite>(invitePath(code), { signal })
}

export function joinClassroom(code: string, userId: string) {
  return apiClient<{ joined: true; alreadyMember: boolean }>(invitePath(code), {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}
