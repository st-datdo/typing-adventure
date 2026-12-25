# Plan: Xét huy hiệu sau mỗi ván, bớt truy vấn lịch sử

Trạng thái: approved
Lesson/PR: phiếu "Xét huy hiệu sau mỗi ván: bỏ truy vấn lịch sử cho huy hiệu đã mở và chỉ lấy cột cần dùng"

## Mục tiêu
- `POST /api/achievements/check` chỉ truy vấn `GameSession` cho huy hiệu lịch sử chưa mở; mở đủ 4 huy hiệu thì không truy vấn bảng này.
- Mỗi truy vấn chỉ lấy 10 cột cần dùng, không lấy `mistakeMap` và `textContent`.
- Không làm: sửa game-engine, client, `schema.prisma`, thêm index hay migration.

## File thay đổi
- `docs/plans/20261225-xet-huy-hieu-sau-moi-van-bo-tr.md`: plan của PTL, có bảng Requirements AC-01..AC-06
- `docs/plans/20261225-xet-huy-hieu-bot-truy-van.md`: plan này
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`: bảng truy vấn theo id huy hiệu, `select` cột
- `typing-adventure/apps/web/src/app/api/achievements/check/route.ts`: đọc huy hiệu đã mở trước, truyền id vào
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`: test AC-01..AC-05

## Interface chạm tới
- `loadAchievementEvidence(userId, claimedGoalStreak, unlockedIds)`: thêm tham số thứ ba.
- Export mới `SESSION_EVIDENCE_QUERIES`.
- Route HTTP không đổi hợp đồng.

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run achievements-check`: mọi test đạt
- `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`, `pnpm build`
- `pnpm --filter @typing-adventure/web test:integration` khi có DB local đã migrate

## Lịch sử
- v1 2026-12-25 00:48: bản đầu.
