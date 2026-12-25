export function maskName(name: string | null): string {
  const chars = Array.from((name ?? '').trim().normalize('NFC'))
  if (chars.length <= 1) return '***'
  return chars.slice(0, chars.length <= 3 ? 1 : 3).join('') + '***'
}
