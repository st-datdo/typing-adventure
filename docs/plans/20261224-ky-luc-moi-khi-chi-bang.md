# Plan: Kỷ lục mới chỉ hiện khi vượt kỷ lục trước

Trạng thái: approved
Lesson/PR: L06

## Mục tiêu
- CelebrationModal so WPM với kỷ lục trước ván vừa chơi; chỉ báo "kỷ lục mới" khi vượt hẳn.
- Lời khen không biến mất sau khi store cập nhật kỷ lục.
- Không sửa `useGameEngine.ts` và `records-store.ts`.

## File thay đổi
- `docs/plans/20261224-prevbestwpm-trong-celebrationm.md`: plan gốc của PTL, có Requirements AC-01..AC-06.
- `docs/plans/20261224-ky-luc-moi-khi-chi-bang.md`: plan này.
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`: chụp kỷ lục trước khi cập nhật, so sánh bằng `>`.
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`: AC-01..AC-04.
- `typing-adventure/apps/web/e2e/kr-result.spec.ts`: AC-05, AC-06.

## Interface chạm tới
không

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run CelebrationModal`: pass.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`: 0 error.
- `pnpm --filter @typing-adventure/web test:e2e kr-result`: pass.

## Lịch sử
- v1 2026-12-24 10:28: bản đầu.
