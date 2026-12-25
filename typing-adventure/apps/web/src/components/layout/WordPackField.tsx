import { t } from '@typing-adventure/i18n'
import type { GameMode, Lang } from '@typing-adventure/game-engine'
import type { WordPackSummary } from '@/lib/api/wordpacks'

interface WordPackFieldProps {
  gameMode: GameMode
  wordPacks: WordPackSummary[]
  selectedWordPackId: string | null
  pendingPackId: string | null
  loadFailed: boolean
  lang: Lang
  onSelect: (packId: string) => void
}

export function WordPackField({
  gameMode,
  wordPacks,
  selectedWordPackId,
  pendingPackId,
  loadFailed,
  lang,
  onSelect,
}: WordPackFieldProps) {
  if (gameMode === 'lesson' || wordPacks.length === 0) return null

  return (
    <div className="side-nav-field">
      <label className="ui-label" htmlFor="nav-pack">
        {t(lang, 'lblWordPack')}
      </label>
      <select
        id="nav-pack"
        className="ui-select"
        value={pendingPackId ?? selectedWordPackId ?? 'default'}
        aria-busy={pendingPackId !== null}
        onChange={(e) => onSelect(e.target.value)}
      >
        <option value="default">{lang === 'vi' ? '📦 Mặc định' : '📦 Default'}</option>
        {wordPacks.map((pack) => (
          <option key={pack.id} value={pack.id}>
            📦 {pack.name} ({pack.wordCount})
          </option>
        ))}
      </select>
      <div role="status">
        {loadFailed && <div className="ta-hint">{t(lang, 'wordPackLoadFailed')}</div>}
      </div>
    </div>
  )
}
