# Plan: Mốc ngày và tuần theo giờ Việt Nam cho bảng xếp hạng và thống kê admin

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `docs/plans/20261225-bang-xep-hang-hom-nay-tuan-va.md`

## Mục tiêu
- "Hôm nay" và "Tuần" của bảng xếp hạng bắt đầu lúc 00:00 và 00:00 thứ Hai giờ Việt Nam, dù máy chủ chạy múi giờ nào.
- Thống kê admin gom phiên, người dùng mới và WPM theo ngày Việt Nam, cùng luật ngày với `getDailyKey`.
- Không đổi khoá JSON, không đổi `leaderboard-query.ts`, không có migration.

## File thay đổi
- `docs/plans/20261225-bang-xep-hang-hom-nay-tuan-va.md`: plan của PTL
- `docs/plans/20261225-moc-ngay-gio-viet-nam.md`: plan này
- `typing-adventure/packages/game-engine/src/day-range.ts`: hàm tính mốc ngày, tuần
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/day-range.test.ts`: test engine
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`: dùng mốc từ engine
- `typing-adventure/apps/web/src/app/api/leaderboard/__tests__/leaderboard-period.test.ts`: test mốc của API
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`: một `now` mỗi request, nhãn từ engine
- `typing-adventure/apps/web/src/lib/admin-stats-query.ts`: gom theo ngày Việt Nam trong SQL
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`: đổi giá trị mong đợi sang ngày Việt Nam

## Interface chạm tới
- Engine export mới: `getDayKeyStart(dayKey)`, `getDayStart(now, daysAgo = 0)`, `getWeekStart(now)`, `getRecentDayKeys(now, days)`.
- `GET /api/leaderboard` và `GET /api/admin/stats`: giữ nguyên tham số và khoá JSON, chỉ đổi mốc ngày.

## Cách kiểm
- Test `day-range` và `leaderboard` đạt với `TZ=UTC` và `TZ=Asia/Ho_Chi_Minh`.
- `pnpm --filter @typing-adventure/web test:integration` đạt (cần Postgres, schema `wt_*`).
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đạt.
- Hai route và `admin-stats-query.ts` không còn `setHours`, `getDay`, `setDate`.

## Lịch sử
- v1 2026-12-25 12:46: bản đầu.
