# Plan: Phòng đua không render lại vùng gõ khi đối thủ có tiến độ mới

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-phong-dua-tien-do-cua-doi-thu`

## Mục tiêu
- Khi chỉ có tiến độ của đối thủ thay đổi, `WordDisplay` và `Keyboard` không render lại (AC-01).
- `progress_update` không đổi số liệu, hoặc của người ngoài phòng, giữ nguyên state (AC-02, AC-03).
- Đường đua và thao tác gõ giữ như cũ (AC-04, AC-05).
- Không làm: sửa server, contract event, anti-cheat, nhịp gửi 250ms, `WordDisplay.tsx`, `Keyboard.tsx`.

## File thay đổi
- `docs/plans/20261225-phong-dua-tien-do-cua-doi-thu.md`: plan gốc của PTL, có Requirements AC-01..AC-06
- `docs/plans/20261225-phong-dua-khong-render-lai-vung-go.md`: plan này
- `typing-adventure/apps/web/src/lib/multiplayer/player-updates.ts`: thêm `applyProgressUpdate`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/player-updates.test.ts`: test AC-02, AC-03
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`: handler `progress_update` trả lại state cũ khi không đổi
- `typing-adventure/apps/web/src/components/multiplayer/RaceTypingArea.tsx`: vùng gõ bọc `memo`
- `typing-adventure/apps/web/src/components/multiplayer/__tests__/RaceTypingArea.test.tsx`: test AC-05 và ranh giới `memo`
- `typing-adventure/apps/web/src/components/multiplayer/__tests__/RaceTrack.test.tsx`: test AC-04
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`: dùng `RaceTypingArea`
- `typing-adventure/apps/web/e2e/race-render.spec.ts`: test AC-01, AC-04, AC-05 trên trang thật

## Interface chạm tới
- `applyProgressUpdate(players, { userId, currentIndex, wpm, accuracy })`: trả về chính `players` khi không có gì đổi.
- `RaceTypingArea`: component `memo`, props `gameState`, `lastKeyFlash`, `onKeyClick`, `inputRef`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer src/components/multiplayer`: pass.
- `pnpm test && pnpm typecheck && pnpm lint && pnpm build`: 0 error.
- Nạp `.wt-env` và `AUTH_SECRET` giống server, rồi `pnpm --filter @typing-adventure/web test:e2e race-render.spec.ts`: pass; AC-01 đỏ khi chưa có `memo`. Cần trình duyệt.

## Lịch sử
- v1 2026-12-25 12:15: bản đầu.
