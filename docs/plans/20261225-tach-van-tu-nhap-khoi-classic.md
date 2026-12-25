# Plan: Tách ván tự nhập và luyện phím yếu khỏi classic

Trạng thái: approved
Lesson/PR: phiếu "Văn bản tự nhập và luyện phím yếu" (chi tiết và AC: `docs/plans/20261225-van-ban-tu-nhap-va-luyen-phim.md`)

## Mục tiêu
- Ván tự nhập và luyện phím yếu không lên bảng xếp hạng, không đổi kỷ lục, không làm nguồn cho bóng ma.
- Các ván này vẫn vào lịch sử, tính tổng số ván, số từ, chuỗi ngày và bản đồ phím sai.
- Không làm: dọn phiên và kỷ lục cũ đã lẫn; chống client gửi sai `gameMode`; đổi schema DB; đổi leaderboard.

## File thay đổi
- `docs/plans/20261225-van-ban-tu-nhap-va-luyen-phim.md`: plan của PTL
- `docs/plans/20261225-tach-van-tu-nhap-khoi-classic.md`: file này
- `typing-adventure/packages/game-engine/src/types.ts`: `PracticeKind`, `SessionMode`, trường `practice`
- `typing-adventure/packages/game-engine/src/engine.ts`: tách `createStateFromText`
- `typing-adventure/packages/game-engine/src/weak-practice.ts`: đánh dấu `weak`
- `typing-adventure/packages/game-engine/src/campaign.ts`: dùng `createStateFromText`
- `typing-adventure/packages/game-engine/src/daily.ts`: dùng `createStateFromText`
- `typing-adventure/packages/game-engine/src/session-mode.ts`: đổi state thành giá trị `gameMode` gửi server
- `typing-adventure/packages/game-engine/src/ghost.ts`: bỏ ván luyện
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/`: `session-mode`, `ghost`, `daily`
- `typing-adventure/apps/web/src/stores/records-store.ts`: `updateRecords` nhận `isPractice`
- `typing-adventure/apps/web/src/lib/record-finished-game.ts`: nhận `isPractice`
- `typing-adventure/apps/web/src/lib/session-history.ts`: select `gameMode`, map thành `practice`
- `typing-adventure/apps/web/src/lib/api/sessions.ts`: kiểu `SessionMode`
- `typing-adventure/apps/web/src/lib/__tests__/`: `record-finished-game`, `records-sync`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: truyền `isPractice`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: gửi `sessionModeOf(gameState)`
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`: ẩn dòng kỷ lục
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`: AC-06
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`: nhận mode mới, giữ kỷ lục
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-practice.test.ts`: AC-02, AC-04
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-history.test.ts`: danh sách trường trả về có thêm `gameMode`
- `typing-adventure/apps/web/src/app/api/__tests__/practice-sessions.int.test.ts`: AC-02, AC-03, AC-05

## Interface chạm tới
- `POST /api/sessions`: `gameMode` nhận thêm `custom`, `weakPractice`.
- `GET /api/sessions`: mỗi phần tử có thêm `gameMode`.
- Export mới của game-engine: `PracticeKind`, `SessionMode`, `SESSION_MODES`, `sessionModeOf`, `isPracticeSession`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không có lỗi.
- `pnpm --filter @typing-adventure/web test:integration`: đạt hết, cần Postgres.

## Lịch sử
- v1 2026-12-25 15:34: bản đầu.
- v2 2026-12-25 15:39: thêm `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts` vì test cũ so khớp toàn bộ state của `createStateFromCustomText`.
