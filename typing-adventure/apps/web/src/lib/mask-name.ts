export function maskName(name: string | null): string {
  if (!name || name.length <= 3) return name ?? '***'
  return name.slice(0, 3) + '***'
}
