# Plan: lưu kết quả đua trong một transaction

Trạng thái: approved
Lesson/PR: Hub, chi tiết ở `docs/plans/20261225-luu-ket-qua-dua-gop-cac-luot-g.md`

## Mục tiêu
- `saveRaceResult` ghi phòng và mọi kết quả trong một transaction gồm 3 lượt ghi; lỗi thì không lưu gì, không còn phòng FINISHED thiếu người.
- Người chơi không còn trong DB bị bỏ qua, những người còn lại vẫn được lưu với `position` gốc.
- Cố ý không làm: không thêm cơ chế thử lại, không đổi schema Prisma, event Socket.IO hay `socket-gateway.ts`.

## Requirements
AC-01 đến AC-06 theo plan chi tiết ở trên. So với `docs/plans/20261211-tach-luu-db-va-dem-nguoc-khoi.md`:
- MP-01 và MP-02 được thay cách kiểm: không còn `findUnique`/`create`/`update` và upsert từng người, mà là một `raceRoom.upsert`, một `raceResult.deleteMany`, một `raceResult.createMany` trong transaction. Kết quả thấy được giữ nguyên: phòng mới lấy dữ liệu từ snapshot, phòng cũ chuyển FINISHED.
- MP-03 giữ nguyên.

## File thay đổi
- `docs/plans/20261225-luu-ket-qua-dua-gop-cac-luot-g.md`: plan chi tiết do Hub ghi.
- `docs/plans/20261225-luu-ket-qua-dua-transaction.md`: file này.
- `typing-adventure/apps/web/src/lib/multiplayer/race-persistence.ts`: lọc người chơi, ghi trong transaction.
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts`: AC-02, AC-04, AC-05.
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`: mock DB mới, AC-06 (MP-03).
- `typing-adventure/apps/web/src/app/api/__tests__/race-persistence.int.test.ts`: tạo, AC-01, AC-03, AC-04.

## Interface chạm tới
Không. Chữ ký `saveRaceResult` và type `RaceSnapshot` giữ nguyên.

## Cách kiểm
Trong `typing-adventure/`, sau `pnpm install` và `db:generate`:
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer` xanh.
- `pnpm --filter @typing-adventure/web test:integration` xanh (cần Postgres, schema `wt_*` đã migrate).
- `pnpm typecheck`, `pnpm lint` (0 error), `pnpm test`, `pnpm build`.

## Lịch sử
- v1 2026-12-25 14:27: bản đầu, PTL đã duyệt.
