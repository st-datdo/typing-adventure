import type { TranslationKey } from '@typing-adventure/i18n'

export type GoogleAccountCode = 'GoogleEmailUnverified' | 'GoogleEmailTaken'

const MESSAGE_KEYS = new Map<string, TranslationKey>([
  ['GoogleEmailUnverified', 'authGoogleEmailUnverified'],
  ['GoogleEmailTaken', 'authGoogleEmailTaken'],
  ['OAuthCallbackError', 'authGoogleFailed'],
])

export function googleErrorKey(code: string | null | undefined): TranslationKey | null {
  return MESSAGE_KEYS.get(code ?? '') ?? null
}

export function googleErrorPath(code: GoogleAccountCode): string {
  return `/login?error=${code}`
}
