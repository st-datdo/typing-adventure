export type FlashType = 'correct' | 'wrong'
export type FlashMap = Record<string, FlashType>

interface KeyClassOptions {
  cls?: string
  finger?: string
  highlighted?: boolean
  pressed?: boolean
  flash?: FlashType
  numpad?: boolean
}

export function addKey(keys: Set<string>, key: string): Set<string> {
  return keys.has(key) ? keys : new Set(keys).add(key)
}

export function removeKey(keys: Set<string>, key: string): Set<string> {
  if (!keys.has(key)) return keys
  const next = new Set(keys)
  next.delete(key)
  return next
}

export function setFlash(flashes: FlashMap, key: string, type: FlashType): FlashMap {
  return flashes[key] === type ? flashes : { ...flashes, [key]: type }
}

export function clearFlash(flashes: FlashMap, key: string): FlashMap {
  if (!(key in flashes)) return flashes
  const next = { ...flashes }
  delete next[key]
  return next
}

export function keyClassName({
  cls,
  finger,
  highlighted,
  pressed,
  flash,
  numpad,
}: KeyClassOptions): string {
  let className = 'key'
  if (numpad) className += ' numpad-key'
  if (cls) className += ` key--${cls}`
  if (finger) className += ` key--finger-${finger}`
  if (highlighted) className += ' key--highlight'
  if (pressed) className += ' key--pressed'
  if (flash) className += ` key--${flash}`
  return className
}
