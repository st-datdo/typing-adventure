# Chi tiết lớp học: lấy phiên gần đây theo từng học sinh thay vì lấy chung N×20 phiên mới nhất

## File thay đổi

- `docs/plans/20261224-phien-gan-day-theo-hoc-sinh.md`
- `typing-adventure/apps/web/src/lib/recent-sessions-query.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-recent-sessions.int.test.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/__tests__/classroom-detail.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Lớp có một em chơi 500 ván gần đây và một em chơi 5 ván cũ hơn: GET /api/admin/classrooms/[id] trả đủ 5 phiên của em thứ hai, đúng wpm, accuracy và date. | Integration test classroom-recent-sessions.int.test.ts: tạo giáo viên, lớp, 2 học sinh, 500 + 5 GameSession, gọi GET với requireAdmin được mock và so recentSessions của em thứ hai. |
| AC-02 | Mỗi học sinh nhận tối đa 10 phiên, đúng là 10 phiên mới nhất của em đó, sắp xếp mới nhất trước. | Integration test: em có 500 ván nhận đúng 10 phiên, danh sách date bằng 10 createdAt lớn nhất theo thứ tự giảm dần. |
| AC-03 | Số dòng phiên đọc từ DB cho biểu đồ không vượt quá số học sinh × 10, và không lẫn phiên của người ngoài danh sách. | Integration test gọi thẳng findRecentSessionsByUser với các em có 500, 5 và 0 ván, thêm một người ngoài danh sách: trả đúng 15 dòng, không có userId của người ngoài. |
| AC-04 | Số truy vấn DB của GET không tăng theo số học sinh; dữ liệu biểu đồ lấy bằng đúng một truy vấn. | Unit test classroom-detail.test.ts mock @typing-adventure/db: đếm tổng lời gọi prisma với lớp 2 em và 30 em, hai số bằng nhau và $queryRaw được gọi đúng 1 lần. |
| AC-05 | Học sinh chưa chơi ván nào nhận recentSessions là []; lớp không có học sinh trả 200 với students rỗng và không chạy truy vấn phiên. | Integration test cho em có 0 ván; unit test cho lớp rỗng kiểm $queryRaw không được gọi. |
| AC-06 | Các trường khác của response (students, assignments, classStats, topMistakes) giữ nguyên hình dạng và cách tính; lỗi DB vẫn trả 500 với thông báo chung. | Unit test so response với dữ liệu mock, và cho $queryRaw reject để kiểm status 500 cùng error 'Failed to fetch classroom details'; xem diff để xác nhận các truy vấn khác không đổi. |

## Vấn đề

GET /api/admin/classrooms/[id] lấy chung số học sinh × 20 phiên mới nhất của cả lớp rồi mới chia tối đa 20 phiên mỗi em. Em chơi nhiều chiếm hết hạn mức, nên em chơi ít có thể nhận danh sách rỗng và cột WPM Trend hiện '—' dù có dữ liệu. MiniWpmChart chỉ vẽ 10 phiên, nên ít nhất một nửa số dòng tải về không được dùng.

## Cách làm

Đã xác nhận lỗi: route.ts dùng `take: allStudentIds.length * 20` chung cho cả lớp, nên em chơi nhiều chiếm hết hạn mức.

1. Viết plan `docs/plans/20261224-phien-gan-day-theo-hoc-sinh.md` theo `_template.md`, trạng thái `approved`.
2. Commit `test:` trước (int test + unit test), rồi commit `feat:`/`fix:` không sửa file test. Trong test, nạp module mới bằng `import()` với đường dẫn để trong biến, như `leaderboard-query.int.test.ts`, để typecheck không vỡ khi module chưa có.
3. Tạo `src/lib/recent-sessions-query.ts`, export `RECENT_SESSIONS_PER_STUDENT = 10` và `findRecentSessionsByUser(userIds: string[], perUser = RECENT_SESSIONS_PER_STUDENT)`. Mảng rỗng thì trả `[]`, không gọi DB. Còn lại chạy đúng một `prisma.$queryRaw` có tham số (không dùng `$queryRawUnsafe`):
```sql
SELECT s."userId", s."wpm", s."accuracy", s."createdAt"
FROM unnest(${userIds}::text[]) AS u("userId")
CROSS JOIN LATERAL (
  SELECT "userId", "wpm", "accuracy", "createdAt", "id"
  FROM "GameSession" g
  WHERE g."userId" = u."userId"
  ORDER BY g."createdAt" DESC, g."id" DESC
  LIMIT ${perUser}
) s
ORDER BY s."userId", s."createdAt" DESC, s."id" DESC
```
Chọn LATERAL thay cho ROW_NUMBER để Postgres dùng index sẵn có `[userId, createdAt desc]` và dừng sau 10 dòng mỗi em. Không sửa schema, không cần migration.
4. Trong GET của `route.ts`, thay `gameSession.findMany` thứ nhất bằng hàm mới, vẫn nằm trong `Promise.all`. Vòng gom theo `userId` giữ lại nhưng bỏ điều kiện `< 20`. Giữ nguyên hình dạng response `recentSessions: { wpm, accuracy, date }[]`.

Không đụng: truy vấn `classSessions` (500 phiên cho topMistakes), `classStats`, DELETE và `page.tsx` (MiniWpmChart đã đảo thứ tự và xử lý tối đa 10 phiên đúng). Không thêm comment vào code.

## Cách kiểm thử

Chạy trong typing-adventure/, cần DB local đã migrate, với DATABASE_URL trỏ tới schema wt_* của worktree:
1. pnpm --filter @typing-adventure/db db:generate
2. pnpm --filter @typing-adventure/web test:integration
3. pnpm test
4. pnpm typecheck && pnpm lint (0 lỗi)

Kiểm tay nếu cần: đăng nhập admin, mở /admin/classroom/<id> của lớp có số ván chênh lệch; cột WPM Trend của em ít chơi hiện các cột thay vì '—', cột mới nhất nằm bên phải.

## Rủi ro

- SQL thô không được Prisma kiểm kiểu: phải giữ đúng tên bảng, cột trong dấu nháy kép và truyền userIds qua tham số.
- createdAt là timestamp không múi giờ: integration test cần so date trả về với giá trị đã ghi để chắc không lệch giờ.
- recentSessions giảm từ tối đa 20 xuống 10. page.tsx chỉ vẽ 10 phiên nên không mất gì; chiều cao cột nay tính theo WPM lớn nhất của 10 phiên đang hiện thay vì 20, nên tỉ lệ có thể khác nhẹ.
- Integration test tạo hơn 500 dòng: dùng createMany, id có tiền tố riêng, chỉ chạy trên schema wt_*. Khi dọn phải xoá lớp trước giáo viên vì quan hệ teacher không cascade.
- Phiếu thống kê admin đang chạy có sửa schema.prisma, nhưng phiếu này không đụng schema nên không xung đột.
