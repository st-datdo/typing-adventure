# Plan: Hồ sơ và Bạn bè dùng i18n

Trạng thái: approved
Lesson/PR: phiếu Hub 20261225-ho-so-va-ban-be-ghi-cung-chu-n

## Mục tiêu
- Lịch sử đua, kỷ lục theo cấp độ và lần hoạt động cuối hiện đúng ngôn ngữ người dùng chọn.
- Không làm: đổi `thLevel`, 'Best WPM', 'Max Streak', class, bố cục hay ngưỡng ngày.

## File thay đổi
- `docs/plans/20261225-i18n-ho-so-ban-be.md`: plan này
- `docs/plans/20261225-ho-so-va-ban-be-ghi-cung-chu-n.md`: plan của PTL
- `typing-adventure/packages/i18n/src/vi.ts`: khoá `profileRaceRecord`, `lastActive*`
- `typing-adventure/packages/i18n/src/en.ts`: cùng bộ khoá
- `typing-adventure/apps/web/src/lib/level-label.ts`: nhãn mức độ
- `typing-adventure/apps/web/src/lib/last-active.ts`: tách từ trang bạn bè
- `typing-adventure/apps/web/src/lib/__tests__/level-label.test.ts`: AC-03
- `typing-adventure/apps/web/src/lib/__tests__/last-active.test.ts`: AC-04, AC-05
- `typing-adventure/apps/web/src/components/social/RaceHistory.tsx`: thắng/thua, cột cấp độ, mức độ
- `typing-adventure/apps/web/src/components/social/LevelRecords.tsx`: tách từ trang hồ sơ
- `typing-adventure/apps/web/src/components/social/__tests__/RaceHistory.test.tsx`: AC-01, 02, 03, 05
- `typing-adventure/apps/web/src/components/social/__tests__/LevelRecords.test.tsx`: AC-03
- `typing-adventure/apps/web/src/app/(social)/profile/[id]/page.tsx`: dùng LevelRecords
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`: dùng formatLastActive

## Interface chạm tới
- `levelLabel(lang, level)`, `formatLastActive(lang, dateStr, now)`, component `LevelRecords`.

## Cách kiểm
- Trong `typing-adventure`: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` đều đạt.

## Lịch sử
- v1 2026-12-25 12:13: bản đầu. `RaceHistory.tsx`, `profileRaceTitle`, `profileRaceRank` đã có từ #89 nên dùng lại.
