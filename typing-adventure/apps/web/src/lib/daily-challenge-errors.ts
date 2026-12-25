export const DAILY_ALREADY_PLAYED = 'Already played today'
export const DAILY_TICKET_INVALID = 'Daily ticket is invalid or expired'
export const DAILY_RUN_TOO_LONG = 'Too many keys in the run'
export const DAILY_RUN_TIME_MISMATCH = 'Run is longer than the time since the ticket was issued'
export const DAILY_RUN_INCOMPLETE = 'Run does not complete today challenge'
export const DAILY_RUN_IMPLAUSIBLE = 'Implausible session result'

const REJECTED: readonly string[] = [
  DAILY_TICKET_INVALID,
  DAILY_RUN_TOO_LONG,
  DAILY_RUN_TIME_MISMATCH,
  DAILY_RUN_INCOMPLETE,
  DAILY_RUN_IMPLAUSIBLE,
]

export type DailyFailure = 'played' | 'rejected' | 'retry'

export function dailyFailure(error: string | undefined): DailyFailure {
  if (error === DAILY_ALREADY_PLAYED) return 'played'
  if (error !== undefined && REJECTED.includes(error)) return 'rejected'
  return 'retry'
}
