const MIN_CUSTOM_TEXT_LENGTH = 2
const UNSUPPORTED = /[^a-z0-9\s;'/\-=,.:"?+@!*]/g

export function cleanCustomText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(UNSUPPORTED, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function getCustomTextInfo(text: string): {
  text: string
  wordCount: number
  charCount: number
  canStart: boolean
} {
  const cleaned = cleanCustomText(text)
  return {
    text: cleaned,
    wordCount: cleaned === '' ? 0 : cleaned.split(' ').length,
    charCount: cleaned.length,
    canStart: cleaned.length >= MIN_CUSTOM_TEXT_LENGTH,
  }
}
