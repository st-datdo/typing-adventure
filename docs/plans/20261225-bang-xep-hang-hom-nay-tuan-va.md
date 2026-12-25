# Bảng xếp hạng "Hôm nay"/"Tuần" và thống kê admin tự tính mốc ngày theo giờ máy chủ, không theo giờ Việt Nam

## File thay đổi

- `docs/plans/20261225-moc-ngay-gio-viet-nam.md`
- `typing-adventure/packages/game-engine/src/day-range.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/day-range.test.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/__tests__/leaderboard-period.test.ts`
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`
- `typing-adventure/apps/web/src/lib/admin-stats-query.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | packages/game-engine export hàm tính mốc đầu ngày và đầu tuần theo UTC+7: 16:59:59.999Z còn thuộc ngày cũ, 17:00:00.000Z là đầu ngày mới; đầu tuần là 00:00 thứ Hai giờ Việt Nam, đúng cả với Chủ nhật và tuần vắt qua năm mới. | Vitest day-range.test.ts với các thời điểm cố định: hai bên mốc 17:00Z, Chủ nhật, thứ Hai 00:00 giờ Việt Nam, 2027-01-01; kiểm cả danh sách khoá ngày tăng dần và kết thúc ở hôm nay. |
| AC-02 | Lúc 06:00 giờ Việt Nam, GET /api/leaderboard?period=daily chỉ lấy ván từ 00:00 cùng ngày giờ Việt Nam. | leaderboard-period.test.ts: giả lập Date là 2026-12-24T23:00:00Z, mock $queryRaw, kiểm cả truy vấn trang và truy vấn đếm đều nhận mốc 2026-12-24T17:00:00.000Z. |
| AC-03 | GET /api/leaderboard?period=weekly lấy ván từ 00:00 thứ Hai giờ Việt Nam; period=all không có mốc thời gian. | leaderboard-period.test.ts: Chủ nhật 2026-12-27T16:59:59Z cho mốc 2026-12-20T17:00:00.000Z; 2026-12-27T17:00:00Z (thứ Hai giờ Việt Nam) cho mốc 2026-12-27T17:00:00.000Z; period=all không có tham số ngày trong truy vấn. |
| AC-04 | Mốc của bảng xếp hạng và toàn bộ số liệu thống kê admin giống hệt nhau khi máy chủ chạy TZ=UTC và TZ=Asia/Ho_Chi_Minh. | Chạy các test engine và leaderboard-period hai lần với TZ=UTC và TZ=Asia/Ho_Chi_Minh; admin-stats.int.test.ts dùng it.each hai TZ với cùng một bộ giá trị mong đợi. |
| AC-05 | Biểu đồ phiên, người dùng mới và WPM gom createdAt theo ngày Việt Nam: bản ghi lúc 16:59:59.999Z vào cột ngày cũ, lúc 17:00:00.000Z vào cột ngày mới, không phụ thuộc TimeZone của phiên DB. | admin-stats.int.test.ts (phiên DB đặt TimeZone Asia/Ho_Chi_Minh): thêm user và ván ở hai bên mốc 17:00Z, kiểm nhãn, count và avgWpm của dailySessions, userGrowth, wpmTrend. |
| AC-06 | sessionsToday, DAU và cột cuối của biểu đồ ngày dùng cùng mốc 00:00 hôm nay giờ Việt Nam; nhãn cột cuối là ngày Việt Nam hiện tại. | admin-stats.int.test.ts: NOW = 2099-06-14T23:00:00Z (06:00 ngày 15 giờ Việt Nam), hai người mỗi người một ván sau 2099-06-14T17:00Z và một ván ngay trước mốc; sessionsToday = 2, dau = 2, cột cuối = { date: '2099-06-15', count: 2 }. |
| AC-07 | API thống kê giữ nguyên các khoá JSON, giới hạn days 7–90, chặn người không phải admin và trả lỗi 500 chung khi DB lỗi. | Các ca AC-05 và AC-06 trong admin-stats.int.test.ts cùng leaderboard-routes.test.ts vẫn đạt. |

## Vấn đề

getPeriodStart trong API bảng xếp hạng và daysAgo trong API thống kê dùng setHours(0,0,0,0), tức múi giờ của máy chủ. Dockerfile không đặt TZ nên container mặc định chạy UTC: "Hôm nay" bắt đầu lúc 7 giờ sáng ở Việt Nam. Thống kê theo ngày cũng gom createdAt theo ngày UTC. Trong khi đó chuỗi ngày chơi dùng getDailyKey (UTC+7) của game-engine, và getWeekDayKeys đã có sẵn ở cùng file. Luật "một ngày" vì vậy nằm rải ở route và cho kết quả khác nhau.

## Cách làm

Viết plan docs/plans/20261225-moc-ngay-gio-viet-nam.md theo _template.md, đánh dấu approved, rồi commit `test:` trước, `feat:`/`fix:` sau. Commit code không sửa file test.

1. Engine: tạo file mới packages/game-engine/src/day-range.ts (tách khỏi daily.ts vì phiếu 4193c2de đang sửa daily.ts). Hàm thuần, dùng lại getDailyKey, getWeekDayKeys, DAILY_TZ_OFFSET_MINUTES import từ './daily'; không dùng setHours/getDay/getDate:
- getDayKeyStart(dayKey: string): Date = Date.parse(`${dayKey}T00:00:00Z`) - DAILY_TZ_OFFSET_MINUTES * 60_000.
- getDayStart(now: Date, daysAgo = 0): Date = getDayKeyStart(getDailyKey(now)) lùi daysAgo * 86_400_000 (Việt Nam không có giờ mùa hè).
- getWeekStart(now: Date): Date = getDayKeyStart(getWeekDayKeys(getDailyKey(now))[0]).
- getRecentDayKeys(now: Date, days: number): string[] = days khoá ngày tăng dần, phần tử cuối là getDailyKey(now).
Export cả bốn hàm từ index.ts.

2. api/leaderboard/route.ts: getPeriodStart nhận now; daily dùng getDayStart(now), weekly dùng getWeekStart(now), all trả null. Không đổi leaderboard-query.ts (đã so sánh createdAt với thời điểm UTC đúng).

3. api/admin/stats/route.ts: bỏ daysAgo. Lấy `const now = new Date()` đúng một lần mỗi request. todayStart = getDayStart(now), weekAgo = getDayStart(now, 7), monthAgo = getDayStart(now, 30), rangeStart = getDayStart(now, days - 1), dayKeys = getRecentDayKeys(now, days), lastDay = khoá cuối. fillDateRange và wpmTrend chạy trên dayKeys, không dùng toISOString().slice để tạo nhãn. Giữ nguyên các khoá JSON và phần activeRooms do phiếu e5523c25 để lại.

4. lib/admin-stats-query.ts: giữ chữ ký { rangeStart, lastDay }. Cận trên của inRange = getDayKeyStart(lastDay) + 1 ngày. Cả hai truy vấn gom theo to_char("createdAt" + make_interval(mins => ${DAILY_TZ_OFFSET_MINUTES}::int), 'YYYY-MM-DD'), vẫn GROUP BY 1. Chỉ cộng độ lệch trong SELECT, giữ điều kiện WHERE trên cột "createdAt" trần để còn dùng index. Không dùng AT TIME ZONE phụ thuộc múi giờ phiên DB.

5. Test cũ: admin-stats.int.tes

## Cách kiểm thử

Chạy trong typing-adventure/:
- TZ=UTC pnpm --filter @typing-adventure/game-engine exec vitest run day-range, rồi lặp lại với TZ=Asia/Ho_Chi_Minh.
- TZ=UTC pnpm --filter @typing-adventure/web exec vitest run leaderboard, rồi lặp lại với TZ=Asia/Ho_Chi_Minh.
- pnpm --filter @typing-adventure/web test:integration (cần Postgres local, schema wt_*), xem admin-stats và leaderboard-query.
- pnpm test, pnpm typecheck, pnpm lint, pnpm build.
- Đọc hai route và admin-stats-query.ts: không còn setHours, getDay, setDate.

## Rủi ro

- Phiếu e5523c25 sửa cùng stats/route.ts và admin-stats.int.test.ts, nên làm sau và giữ nguyên phần phòng đua của phiếu đó.
- Nhiều phiếu khác thêm export vào game-engine/src/index.ts; chỉ thêm một khối export nhỏ để dễ gộp.
- Test tích hợp cũ khoá hành vi theo UTC nên phải đổi giá trị mong đợi; QC cần xem không có ca nào bị bỏ hoặc nới lỏng.
- Cộng độ lệch vào createdAt trong WHERE sẽ làm mất tác dụng của index; chỉ cộng trong SELECT.
- Số liệu ngày cũ trên dashboard sẽ dịch sang cột khác so với trước khi sửa. Đây là thay đổi mong muốn, không cần migration.
- Đổi process.env.TZ khi đang chạy có thể không có tác dụng trong worker thread; test phải kiểm getTimezoneOffset hoặc đặt TZ từ dòng lệnh.
