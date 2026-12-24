# Bảng xếp hạng: chọn điểm cao nhất mỗi người ngay trong DB thay vì tải mọi ván chơi

## File thay đổi

- `docs/plans/20261224-bang-xep-hang-loc-trong-db.md`
- `typing-adventure/apps/web/src/lib/leaderboard-query.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/friends/route.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/__tests__/leaderboard-routes.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/leaderboard-query.int.test.ts`
- `typing-adventure/packages/db/prisma/schema.prisma`
- `typing-adventure/packages/db/prisma/migrations/20261224120000_leaderboard_index/migration.sql`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Mỗi user có nhiều ván chỉ xuất hiện một lần, với wpm, accuracy và score của ván điểm cao nhất; việc lọc trùng, sắp xếp và phân trang chạy trong Postgres, DB trả về không quá `limit` dòng. | Integration test tạo nhiều ván cho mỗi user, gọi `findBestSessions` và GET /api/leaderboard rồi kiểm kết quả. Đọc code: truy vấn có DISTINCT ON và LIMIT/OFFSET trong SQL, hai route không còn `findMany` với `distinct` trên gameSession. |
| AC-02 | `meta.total` là số user khác nhau khớp mode, level và period, đếm bằng COUNT(DISTINCT) trong DB và trả về kiểu number. | Integration test so `total` trước và sau khi thêm N user, mỗi người nhiều ván: tăng đúng N. Đọc code: không còn `groupBy` rồi lấy `.length`. |
| AC-03 | Thứ tự khi bằng điểm là cố định (createdAt sớm hơn đứng trước, rồi tới userId), và đi hết các trang không trùng hay sót người. | Integration test tạo ít nhất 5 user, có nhóm bằng điểm và có cặp trùng cả createdAt; duyệt với limit=2 qua các offset, ghép lại phải bằng kết quả lấy một lần và đúng thứ tự mong đợi. |
| AC-04 | Lọc `period` daily/weekly đúng mốc thời gian, không phụ thuộc TimeZone của phiên DB; ván cũ điểm cao không lọt vào kỳ hiện tại. | Integration test gọi `findBestSessions` với `periodStart` cố định và các ván ngay trước, đúng và ngay sau mốc: ván trước mốc bị loại, hai ván còn lại được tính. |
| AC-05 | Bảng xếp hạng bạn bè chỉ gồm bản thân và bạn đã ACCEPTED, mỗi người một dòng với điểm cao nhất, tối đa 50 dòng. | Integration test mock `getSessionUser`, tạo bạn ACCEPTED, bạn PENDING và người lạ, gọi GET /api/leaderboard/friends và kiểm danh sách cùng `isMe`. |
| AC-06 | Định dạng JSON của hai route không đổi: các trường, kiểu dữ liệu, tên được che ở route công khai, meta `{ total, page, limit }`, friends không có meta, lỗi DB trả 500 với thông báo cũ. | Unit test `leaderboard-routes.test.ts` mock tầng DB và so `toEqual` toàn bộ body của hai route, gồm cả trường hợp lỗi DB và chưa đăng nhập (401). |
| AC-07 | Có migration mới chỉ thêm index (gameMode, level, userId, score DESC, createdAt) trên GameSession, khớp schema.prisma, không sửa migration cũ. | Đọc migration.sql: chỉ có một CREATE INDEX. Áp migration lên DB local sạch thành công, rồi chạy `prisma migrate diff` từ DB sang schema.prisma không thấy khác biệt ở GameSession. |

## Vấn đề

GET /api/leaderboard và /api/leaderboard/friends dùng findMany với `distinct: ['userId']` kèm `take`/`skip`. schema.prisma không bật preview feature `nativeDistinct`, nên theo cách Prisma hoạt động mặc định, việc lọc trùng và cắt trang làm trong bộ nhớ sau khi đọc mọi ván khớp mode/level. `total` lại groupBy toàn bộ userId rồi lấy `.length`. GameSession chỉ có index [gameMode, level], không có score, nên chi phí tăng theo tổng số ván chứ không theo số dòng trả về. Route công khai này cũng không có rate limit. Chưa đo thời gian thực tế.

## Cách làm

1. Tạo plan `docs/plans/20261224-bang-xep-hang-loc-trong-db.md` theo `_template.md`, đánh dấu approved. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test.

2. Tạo `apps/web/src/lib/leaderboard-query.ts` (không comment), dùng `prisma.$queryRaw` và `Prisma.sql` có tham số; cấm `$queryRawUnsafe` và nối chuỗi. Export:
- `findBestSessions({ mode, level, periodStart?, userIds?, limit, offset })` trả các dòng phẳng `{ userId, name, avatar, wpm, accuracy, score }`.
- `countRankedUsers({ mode, level, periodStart? })` trả number.
Hai hàm dùng chung một hàm dựng điều kiện WHERE.

3. SQL của `findBestSessions`:
- CTE `best`: `SELECT DISTINCT ON ("userId") "userId", wpm, accuracy, score, "createdAt" FROM "GameSession" WHERE ... ORDER BY "userId", score DESC, "createdAt" ASC, id ASC`.
- CTE `page`: lấy từ `best`, `ORDER BY score DESC, "createdAt" ASC, "userId" ASC LIMIT/OFFSET`.
- Ngoài cùng JOIN `"User"` để lấy name, avatar, rồi lặp lại đúng ORDER BY đó, vì JOIN không giữ thứ tự.
- Quy tắc bằng điểm: ai đạt điểm trước đứng trên, sau đó tới userId.
- `userIds` dùng `"userId" IN (${Prisma.join(userIds)})`; mảng rỗng thì trả [] ngay.
- Không ghi tên schema trước tên bảng, vì worktree dùng schema `wt_*` qua search_path.

4. `countRankedUsers`: `SELECT COUNT(DISTINCT "userId")::int AS total`. Phải ép `::int`, nếu không Prisma trả BigInt và JSON lỗi.

5. Mốc thời gian: `createdAt` là TIMESTAMP(3) không múi giờ, Prisma ghi theo UTC. Không so sánh trực tiếp với Date trong raw SQL, vì có thể lệch theo TimeZone của phiên DB. Dùng `"createdAt" >= CAST(${periodStart.toISOString()}::text AS timestamp)`.

6. Route `leaderboard`: giữ nguyên Zod, `getPeriodStart`, `maskName`, meta và try/catch; gọi hai hàm bằng `Promise.all`. Route `friends`: giữ phần lấy bạn bè, gọi `findBestSessions` với `userIds`, limit 50, offset 0; giữ `name ?? '***'`, `isMe` và không thêm meta.

7. Schema: thêm vào GameSession `@@index([gameMode, level, userId, score(sort: Desc), createdAt])`. Cột user

## Cách kiểm thử

Trong `typing-adventure/`, với Postgres local đang chạy và DATABASE_URL trỏ tới schema `wt_*` của worktree:
1. `pnpm --filter @typing-adventure/db db:generate`, rồi `pnpm --filter @typing-adventure/db exec prisma migrate deploy`.
2. `pnpm typecheck`, `pnpm lint`, `pnpm test`.
3. `pnpm --filter @typing-adventure/web test:integration`.
4. Tuỳ chọn: chạy EXPLAIN ANALYZE cho truy vấn trên dữ liệu lớn và ghi kết quả vào PR. Bảng nhỏ có thể vẫn dùng Seq Scan, không tính là lỗi.
Nếu không có DB local, ghi rõ là phần integration và migration chưa kiểm được, không coi là đạt.

## Rủi ro

- `migration.sql` và `schema.prisma` cần người xem trước khi mở PR. Không tránh được vì phiếu cần index mới.
- CREATE INDEX thường sẽ chặn ghi vào GameSession trong lúc tạo; nếu bảng production đã lớn, nên chạy lúc ít người dùng.
- Index mới làm mỗi lần lưu ván tốn thêm chút chi phí ghi.
- DISTINCT ON vẫn duyệt các ván khớp mode/level bên trong DB: phiếu này bỏ việc tải chúng về Node, chứ không làm chi phí DB thành hằng số. Nếu dữ liệu rất lớn thì cần bảng điểm cao nhất riêng.
- Raw SQL không được Prisma kiểm kiểu: chú ý BigInt, múi giờ và tên cột có dấu ngoặc kép.
- Thứ tự giữa những người bằng điểm có thể khác trước, vì trước đây không cố định.
- Route công khai vẫn chưa có rate limit.
