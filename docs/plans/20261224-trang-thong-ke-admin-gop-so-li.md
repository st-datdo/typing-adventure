# Trang thống kê admin: gộp số liệu theo ngày trong DB và thêm index createdAt

## File thay đổi

- `docs/plans/20261224-thong-ke-admin-gop-trong-db.md`
- `typing-adventure/apps/web/src/lib/admin-stats-query.ts`
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`
- `typing-adventure/packages/db/prisma/schema.prisma`
- `typing-adventure/packages/db/prisma/migrations/20261224130000_game_session_created_at_index/migration.sql`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Số ván, WPM trung bình và người dùng mới theo ngày được GROUP BY trong DB; mỗi truy vấn trả tối đa `days` dòng, kể cả khi server chạy múi giờ +7. | Đọc route.ts và admin-stats-query.ts: không còn findMany trên gameSession/user để gom ngày. Integration test tạo nhiều ván mỗi ngày phủ cả hai đầu khoảng, gọi hàm truy vấn với days=7 và kiểm số dòng <= 7; chạy với TZ=UTC và TZ=Asia/Ho_Chi_Minh. |
| AC-02 | DAU/WAU/MAU tính bằng COUNT(DISTINCT userId) trong DB và mỗi người chỉ được đếm một lần trong mỗi khoảng. | Integration test: một người chơi nhiều ván hôm nay, một người chỉ chơi 5 ngày trước, một người chỉ chơi 20 ngày trước; kết quả dau=1, wau=2, mau=3. Đọc code xác nhận không còn groupBy userId rồi lấy .length. |
| AC-03 | Với dữ liệu cố định, dailySessions, userGrowth, wpmTrend, dau, wau, mau và sessionsToday giống bản cũ: đủ `days` phần tử theo thứ tự tăng dần, ngày trống bằng 0, WPM trung bình làm tròn như cũ. | Integration test giả lập Date cố định, so với giá trị mong đợi viết cứng, gồm ngày trống và ngày có trung bình lẻ .5. Các ca này phải xanh trên route cũ (commit test) và route mới. |
| AC-04 | Ranh giới ngày giữ theo ngày UTC như bản cũ và không phụ thuộc TimeZone của phiên DB. | Integration test tạo ván và user lúc 23:59:59.999Z và 00:00:00.000Z hôm sau, kiểm mỗi bản ghi rơi đúng ngày; thêm bản ghi ngay trước và đúng tại rangeStart. Chạy file test với TZ=UTC và TZ=Asia/Ho_Chi_Minh, và một lượt với phiên DB đặt TimeZone khác UTC (ví dụ PGOPTIONS không áp dụng cho Prisma thì dùng tham số options trong DATABASE_URL hoặc SET LOCAL trong transaction). |
| AC-05 | Có migration thêm index GameSession(createdAt), khớp schema.prisma; truy vấn khoảng ngày hẹp trên dữ liệu mẫu lớn dùng index này. | Integration test trong transaction rồi rollback: chèn ít nhất 20.000 ván rải trên 365 ngày bằng generate_series, chạy ANALYZE, EXPLAIN truy vấn lọc createdAt trong 1 ngày và kiểm plan chứa GameSession_createdAt_idx. Chạy `prisma migrate status` không còn migration chờ và `prisma migrate diff` từ DB sang schema.prisma không có khác biệt. |
| AC-06 | Hành vi còn lại của API không đổi: requireAdmin vẫn chặn trước truy vấn, `days` vẫn kẹp trong 7–90, các trường JSON khác giữ nguyên, lỗi DB trả 500 với thông báo chung. | Integration test gọi days=1 và days=999, kiểm mảng dài 7 và 90, và kiểm danh sách khoá của data. Đọc diff route.ts để xác nhận phần requireAdmin, catch và các truy vấn khác không đổi. |

## Vấn đề

GET /api/admin/stats tải mọi GameSession (tới 90 ngày) và mọi User mới về Node chỉ để đếm và tính trung bình theo ngày, không có giới hạn số dòng. DAU/WAU/MAU groupBy userId rồi chỉ dùng `.length`. Các truy vấn lọc riêng theo createdAt không có index phù hợp: GameSession chỉ có [userId, createdAt], [gameMode, level], [wpm]. Heatmap lỗi gõ cũng lọc và sắp xếp theo createdAt nên chịu cùng vấn đề.

## Cách làm

Làm sau phiếu bảng xếp hạng vì cùng sửa schema.prisma và thêm migration.

1. Viết plan `docs/plans/20261224-thong-ke-admin-gop-trong-db.md` theo `_template.md`, đánh dấu approved. Commit `test:` trước `feat:`.

2. Viết integration test trước (`admin-stats.int.test.ts`), chạy với route cũ để chốt JSON hiện tại. Các ca về JSON phải xanh cả trước lẫn sau khi đổi; ca EXPLAIN và số dòng thì đỏ trước. Mock `@/lib/admin-guard` như `wordpacks-moderation.int.test.ts`. Giả lập riêng Date (`vi.useFakeTimers({ toFake: ['Date'] })`) ở một mốc tương lai xa như 2099-06-15 để dữ liệu sẵn có trong schema không lọt vào khoảng ngày. Tự dọn user/session đã tạo.

3. Tạo `apps/web/src/lib/admin-stats-query.ts` dùng `prisma.$queryRaw` dạng tagged template (không dùng `$queryRawUnsafe`), không ghi cứng tên schema:
- Theo ngày cho GameSession: `to_char("createdAt", 'YYYY-MM-DD') AS date`, `COUNT(*)::int`, `SUM(wpm)::float8`, GROUP BY 1. Làm tròn vẫn bằng `Math.round(total / count)` ở Node để giống hệt bản cũ.
- Theo ngày cho User: tương tự, chỉ đếm.
- DAU/WAU/MAU: một truy vấn `COUNT(DISTINCT "userId") FILTER (WHERE "createdAt" >= ...)::int` với WHERE từ monthAgo.
- Cột là TIMESTAMP(3) không múi giờ, lưu giờ UTC, nên to_char trực tiếp trên cột cho đúng ngày UTC như `toISOString().slice(0, 10)`. Không dùng AT TIME ZONE.
- Tham số thời gian không được phụ thuộc TimeZone của phiên DB: truyền chuỗi ISO với `${iso}::text::timestamp` hoặc cách tương đương đã kiểm.
- Chặn trên cho hai truy vấn theo ngày: `< 00:00 UTC của ngày ngay sau nhãn cuối` (nhãn cuối là `daysAgo(0).toISOString().slice(0, 10)`). Khi server chạy múi giờ +7, khoảng cũ có thể chạm `days + 1` ngày UTC; ngày thừa vốn không có nhãn nên bị bỏ, chặn trên giữ nguyên kết quả và bảo đảm tối đa `days` dòng. Không thêm chặn trên cho DAU/WAU/MAU và sessionsToday.

4. Trong `route.ts` thay hai findMany và ba groupBy theo userId bằng các hàm trên, vẫn trong Promise.all và try/catch. Giữ nguyên `daysAgo`, cách điền ngày trống, tham số `days`,

## Cách kiểm thử

Trong worktree tạo bằng scripts/wt-new.sh (DATABASE_URL phải có schema=wt_<slug>), Postgres đang chạy, từ `typing-adventure/`:
1. `pnpm --filter @typing-adventure/db db:generate` rồi `pnpm --filter @typing-adventure/db exec prisma migrate deploy`.
2. `TZ=UTC pnpm --filter @typing-adventure/web test:integration`.
3. `TZ=Asia/Ho_Chi_Minh pnpm --filter @typing-adventure/web test:integration`.
4. `pnpm typecheck`, `pnpm lint`, `pnpm test`.
5. Tuỳ chọn: đăng nhập admin, mở dashboard và đổi khoảng ngày, biểu đồ vẫn đủ ngày.

## Rủi ro

- Có schema.prisma và migration nên cần người xem trước khi mở PR; không tránh được vì index là yêu cầu chính.
- CREATE INDEX thường khoá ghi bảng GameSession trong lúc tạo. Bảng lớn thì nên triển khai lúc vắng người chơi. Index mới cũng thêm một ít chi phí mỗi lần lưu ván.
- Tham số thời gian trong raw SQL dễ lệch theo TimeZone của phiên DB; đã có tiêu chí kiểm riêng.
- COUNT và SUM trong Postgres trả bigint, JSON không tuần tự hoá được nếu quên ép kiểu.
- Khi server không chạy UTC, nhãn ngày vẫn lệch như bản cũ (ở +7, nhãn cuối là hôm qua theo UTC). Phiếu yêu cầu giữ JSON giống bản cũ nên không sửa ở đây.
- count và avg toàn bảng, groupBy gameMode vẫn quét cả bảng; ngoài phạm vi phiếu.
- Khoảng ngày rộng chiếm phần lớn bảng thì Postgres có thể vẫn chọn quét tuần tự; điều này bình thường.
