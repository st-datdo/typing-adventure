# DB: thêm index RaceResult theo userId và bỏ các index trùng trên GameSession, User, UserAchievement

## File thay đổi

- `docs/plans/20261225-index-race-result-bo-index-trung.md`
- `typing-adventure/packages/db/prisma/schema.prisma`
- `typing-adventure/packages/db/prisma/migrations/20261225130000_race_result_user_index/migration.sql`
- `typing-adventure/apps/web/src/app/api/__tests__/db-indexes.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Sau khi chạy migration, bảng RaceResult có index RaceResult_userId_createdAt_idx trên (userId, createdAt DESC). | db-indexes.int.test.ts đọc pg_indexes theo current_schema() và so indexdef với ("userId", "createdAt" DESC). |
| AC-02 | Sau migration không còn GameSession_gameMode_level_idx, User_email_idx và UserAchievement_userId_idx. Các index GameSession(gameMode, level, userId, score DESC, createdAt), GameSession(userId, createdAt DESC), GameSession(createdAt) và User(parentId) vẫn còn. | db-indexes.int.test.ts lấy danh sách indexname và indexdef từ pg_indexes, kiểm 3 tên cũ vắng mặt và 4 index cần giữ có mặt. |
| AC-03 | GameSession_wpm_idx bị bỏ, và plan ghi kết quả tìm toàn repo cho thấy không có truy vấn GameSession nào lọc hoặc sắp theo wpm. Nếu tìm thấy truy vấn như vậy thì index được giữ và plan ghi rõ truy vấn đó. | QC tự tìm toàn repo các orderBy, where và SQL thô dùng wpm, đối chiếu với plan; db-indexes.int.test.ts kiểm trạng thái index khớp với kết luận. |
| AC-04 | Ràng buộc unique của User.email và UserAchievement(userId, achievementId) còn nguyên: tạo bản ghi trùng bị từ chối, còn nhiều user có email null vẫn tạo được. | db-indexes.int.test.ts tạo bản ghi trùng cho từng bảng và mong lỗi Prisma P2002, rồi tạo hai user email null thành công. |
| AC-05 | Với 20.000 RaceResult của 200 user, truy vấn 20 kết quả mới nhất theo một userId dùng RaceResult_userId_createdAt_idx. | db-indexes.int.test.ts chèn dữ liệu trong transaction, chạy analyze và explain, kiểm kế hoạch chứa tên index mới, rồi rollback. |
| AC-06 | GET /api/users/[id] của user có 25 kết quả đua trả đúng 20 kết quả mới nhất, giảm dần theo createdAt. | db-indexes.int.test.ts tạo 25 phòng và kết quả với createdAt khác nhau, gọi handler GET và so thứ tự raceResults. |
| AC-07 | Schema Prisma khớp với DB sau migration, và các test tích hợp sẵn có (bảng xếp hạng, thành tích, thống kê admin) vẫn qua. | Sau migrate deploy, chạy prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code và mong mã thoát 0; chạy toàn bộ test:integration. |

## Vấn đề

Hồ sơ công khai lấy 20 kết quả đua mới nhất theo userId, nhưng RaceResult chỉ có unique (roomId, userId) nên không có index nào bắt đầu bằng userId và phải quét bảng. Ngược lại, có index bị trùng: GameSession(gameMode, level) là tiền tố của index bảng xếp hạng; User(email) và UserAchievement(userId) đã được unique tương ứng phủ. GameSession(wpm) không thấy truy vấn nào trong các file đã đọc lọc hay sắp theo wpm. Mỗi ván chơi phải cập nhật thêm các index GameSession thừa này.

## Cách làm

Chỉ đổi index, không đổi cột, ràng buộc hay code route.

1. Viết `docs/plans/20261225-index-race-result-bo-index-trung.md` theo `docs/plans/_template.md`, trạng thái `approved`, liệt kê đúng 4 file của phiếu.

2. Commit `test:` trước. Tạo `typing-adventure/apps/web/src/app/api/__tests__/db-indexes.int.test.ts`, theo mẫu `admin-stats.int.test.ts`: kiểm `current_schema()` khớp `/^wt_/`, id có tiền tố theo runId, dọn dữ liệu trong `afterEach`, `$disconnect` trong `afterAll`. Khi dọn, xoá RaceResult/RaceRoom trước rồi mới xoá User, vì FK `RaceResult.userId` là RESTRICT. Test gồm:
- Đọc `pg_indexes` theo `current_schema()`: có index mới, không còn 4 index cũ, các index cần giữ vẫn còn.
- Hai ràng buộc unique vẫn chặn bản ghi trùng (Prisma lỗi `P2002`), và nhiều User có email null vẫn tạo được.
- EXPLAIN trong transaction rồi rollback, như AC-05 của admin-stats: chèn 200 user, 100 phòng và 20.000 RaceResult (mỗi cặp phòng/user một dòng, `createdAt` khác nhau) bằng `generate_series`, chạy `analyze "RaceResult"`, rồi `explain` câu `where "userId" = ... order by "createdAt" desc limit 20`.
- Gọi `GET /api/users/[id]` với user có 25 kết quả đua, kiểm trả đúng 20 kết quả mới nhất, giảm dần theo `createdAt`.

3. Commit tiếp theo sửa `schema.prisma`:
- `RaceResult`: thêm `@@index([userId, createdAt(sort: Desc)])`.
- `GameSession`: bỏ `@@index([gameMode, level])` và `@@index([wpm(sort: Desc)])`. Giữ index 5 cột của bảng xếp hạng, `[userId, createdAt desc]` và `[createdAt]`.
- `User`: bỏ `@@index([email])`, giữ `@unique` và `@@index([parentId])`.
- `UserAchievement`: bỏ `@@index([userId])`, giữ `@@unique([userId, achievementId])`.

4. Tạo migration mới `20261225130000_race_result_user_index`, không sửa migration cũ. Timestamp này đứng sau `20261225120000_classroom_min_accuracy` của phiếu đang chạy. Nội dung:
- `DROP INDEX "GameSession_gameMode_level_idx"`
- `DROP INDEX "GameSession_wpm_idx"`
- `DROP INDEX "User_email_idx"`
- `DROP INDEX "UserAchievement_userId_idx"`
- `CREATE INDE

## Cách kiểm thử

Chạy trong `typing-adventure/`, với Postgres local đang chạy và `DATABASE_URL` trỏ tới schema `wt_*` của worktree:
1. `pnpm --filter @typing-adventure/db exec prisma migrate deploy`: migration mới áp dụng không lỗi.
2. `pnpm --filter @typing-adventure/db exec prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`: mã thoát 0.
3. `pnpm --filter @typing-adventure/db db:generate`
4. `pnpm --filter @typing-adventure/web test:integration`: file mới và các file int test sẵn có đều qua.
5. `pnpm typecheck && pnpm lint && pnpm test`
Kiểm test có tác dụng: chạy `db-indexes.int.test.ts` trước khi áp migration, các test về index và EXPLAIN phải đỏ.

## Rủi ro

- Phiếu buộc phải sửa `schema.prisma` và thêm migration SQL, nên cần người xem trước khi mở PR.
- `CREATE INDEX` và `DROP INDEX` thường khoá bảng trong lúc chạy. Nếu bảng production đã lớn, nên triển khai lúc ít người dùng.
- `/api/admin/stats` tính trung bình wpm trên toàn bộ GameSession. Postgres có thể đang quét riêng index wpm cho phép tính này, nên trang thống kê admin có thể chậm hơn khi bảng lớn. Chấp nhận vì trang này ít được mở, còn index phải cập nhật ở mỗi ván chơi.
- Truy vấn chỉ lọc (gameMode, level) sẽ dùng index 5 cột, lớn hơn một chút nhưng vẫn phủ tiền tố.
- Phiếu 84760bba cũng sửa `schema.prisma` và thêm migration; làm sau phiếu đó để tránh xung đột và giữ đúng thứ tự migration.
- Hoàn tác: thêm migration mới tạo lại 4 index cũ và bỏ index mới; không mất dữ liệu.
