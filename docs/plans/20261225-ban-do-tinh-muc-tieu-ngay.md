# Plan: Bản đồ phiêu lưu được tính vào mục tiêu ngày

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-go-o-ban-do-phieu-luu-khong-du`

## Mục tiêu
- Gõ ở Bản đồ phiêu lưu được cộng vào mục tiêu luyện tập hằng ngày, cùng luật với màn gõ chính (AC-01 đến AC-04).
- Quyết định phạm vi do PTL đưa ra: có tính bản đồ, vì đó là bài luyện gõ dùng chung `processKeypress` với màn chính và không nằm trong danh sách loại trừ của plan `20261211-muc-tieu-luyen-tap-hang-ngay-p.md`. Chủ dự án có thể xem lại ở PR; muốn bỏ thì gỡ lời gọi `recordKeystroke` trong `adventure-press.ts`.
- Không làm: tính mini game, chế độ Little hay phòng đua (AC-05); vòng tiến độ trên bản đồ; key i18n mới; xét huy hiệu `goal_3`/`goal_7` trên bản đồ. Cách chơi bản đồ không đổi (AC-06).

## File thay đổi
- `docs/plans/20261225-go-o-ban-do-phieu-luu-khong-du.md`: plan gốc của PTL, có Requirements AC-01..AC-06
- `docs/plans/20261225-ban-do-tinh-muc-tieu-ngay.md`: plan này
- `docs/plans/20261211-muc-tieu-luyen-tap-hang-ngay-p.md`: thêm dòng Lịch sử về phạm vi mới
- `typing-adventure/apps/web/src/lib/adventure-press.ts`: xử lý một phím trên bản đồ và cộng mục tiêu ngày
- `typing-adventure/apps/web/src/lib/__tests__/adventure-press.test.ts`: test AC-01 đến AC-03
- `typing-adventure/apps/web/src/components/adventure/AdventurePlay.tsx`: gọi hàm trên, phát `fanfare` khi đạt mục tiêu
- `typing-adventure/apps/web/e2e/adventure-daily-goal.spec.ts`: test AC-04, AC-06

## Interface chạm tới
- `pressAdventureKey(state, char, now, today, goalMinutes)`: trả `{ next, isCorrect, goalReached, result }`, hoặc `null` khi màn đã kết thúc

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run adventure-press adventure-ui daily-goal`: pass.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.
- `pnpm --filter @typing-adventure/web test:e2e adventure-daily-goal.spec.ts` (cần biến `PORT`): pass.

## Lịch sử
- v1 2026-12-25 03:00: bản đầu.
