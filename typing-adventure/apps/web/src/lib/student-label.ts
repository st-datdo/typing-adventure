export function studentLabel({
  name,
  email,
}: {
  name: string | null
  email: string | null
}): string {
  return name?.trim() || email?.split('@')[0] || 'Unknown'
}
