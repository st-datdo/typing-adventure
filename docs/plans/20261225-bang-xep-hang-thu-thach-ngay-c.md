# Bảng xếp hạng thử thách ngày: cộng điểm và xếp hạng trong DB thay vì tải mọi kết quả về Node

## File thay đổi

- `docs/plans/20261225-bang-thu-thach-ngay-gop-trong-db.md`
- `typing-adventure/apps/web/src/lib/daily-leaderboard-query.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/route.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/daily-leaderboard-query.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Truy vấn xếp hạng trả tối đa limit + 1 dòng dù có bao nhiêu người chơi, và route không còn gọi dailyChallengeResult.findMany. Truy vấn lấy danh sách bạn bè không tính vào giới hạn này. | Test tích hợp: tạo ít nhất 10 người chơi, gọi findDailyRanking với limit 3 và người xem ở cuối bảng, nhận đúng 4 dòng; người xem trong top 3 thì nhận 3 dòng. Đọc route.ts xác nhận không còn findMany trên dailyChallengeResult. |
| AC-02 | Bảng ngày chỉ tính hôm nay, bảng tuần cộng điểm từ thứ Hai đến Chủ nhật. Thứ hạng theo tổng điểm giảm dần, rồi số ngày chơi giảm dần, rồi userId tăng dần theo mã ký tự. | Test tích hợp gọi GET với period=day và period=week: có kết quả ngoài tuần bị loại, một cặp bằng điểm khác số ngày, một cặp bằng cả hai và khác userId (có chữ hoa và chữ thường). So rank, score, wpm cao nhất, accuracy trung bình làm tròn và days. |
| AC-03 | Trên bảng chung, người bật hideFromLeaderboard không xuất hiện và không chiếm hạng với người khác, nhưng tự xem thì vẫn thấy hạng của mình. Người có settings rỗng hoặc hideFromLeaderboard=false vẫn hiện. | Test tích hợp: người ẩn có điểm cao nhất; người khác xem thấy hạng 1 là người kế tiếp; chính người ẩn xem thấy me.rank = 1. Có người chơi với settings {} và với giá trị false. |
| AC-04 | scope=friends chỉ gồm người xem và bạn đã ACCEPTED (cả hai chiều), kể cả bạn đang bật ẩn; ageGroup chỉ giữ kết quả đúng nhóm tuổi. | Test tích hợp với bạn đã nhận lời ở cả hai chiều, một bạn PENDING, một người lạ và một bạn bật ẩn; test riêng gọi ageGroup=kid khi có cả kết quả big. |
| AC-05 | me có đúng hạng thật khi người xem nằm ngoài limit, không bị thêm vào entries, và là null khi người xem chưa chơi trong kỳ. | Test tích hợp gọi GET với limit=1: entries có 1 dòng, me.rank đúng hạng thật; người xem chưa có kết quả thì me = null và entries vẫn đủ. |
| AC-06 | Mỗi mục trong phản hồi chỉ có accuracy, avatar, days, isMe, name (đã che), rank, score, wpm; các số là number. Query sai vẫn trả 400, chưa đăng nhập 401, lỗi DB trả 500 với thông báo chung. | Unit test của route: so tập khoá của entries và me, kiểm JSON không chứa userId, email, settings; kiểm 400, 401, và 500 khi hàm truy vấn ném lỗi. |

## Vấn đề

GET /api/daily-challenge/leaderboard gọi findMany không giới hạn cho cả ngày hoặc cả tuần, kèm tên, avatar và toàn bộ JSON settings của từng người. Sau đó Node mới cộng điểm, lọc người ẩn, sắp xếp rồi cắt còn tối đa 50 dòng. Bảng tuần tải tới 7 dòng mỗi người chơi cho mỗi lượt xem. Đây là route khác với bảng xếp hạng chung đã được chuyển sang truy vấn DB.

## Cách làm

1. Viết docs/plans/20261225-bang-thu-thach-ngay-gop-trong-db.md theo _template.md, đánh dấu approved, rồi mới sửa code.

2. Tạo apps/web/src/lib/daily-leaderboard-query.ts, export findDailyRanking({ dayKeys, ageGroup?, userIds?, viewerId, limit }). Hàm chạy một prisma.$queryRaw, mọi giá trị truyền bằng tham số Prisma.sql / Prisma.join, không nối chuỗi. Các bước SQL:
- CTE totals: từ "DailyChallengeResult", lọc "dayKey" IN (...), thêm "ageGroup" và "userId" IN (...) khi có; GROUP BY "userId"; lấy SUM(score), MAX(wpm), SUM(accuracy), COUNT(*).
- CTE ranked: JOIN "User" u, tính ROW_NUMBER() OVER (ORDER BY score DESC, days DESC, "userId" COLLATE "C" ASC). COLLATE "C" để giữ thứ tự như phép so sánh chuỗi hiện tại của JS.
- Chỉ khi không có userIds (bảng chung), CTE ranked lọc: u."id" = viewerId OR (u."settings" -> 'hideFromLeaderboard') IS DISTINCT FROM 'true'::jsonb. Phải lọc trước khi đánh số hạng. Dùng IS DISTINCT FROM vì khoá thường không có (NULL). Chỉ giá trị boolean true mới ẩn, giống isHidden hiện tại.
- SELECT cuối: rank <= limit OR "userId" = viewerId, ORDER BY rank. Không SELECT settings hay email.
- Ép kiểu các số tổng hợp về ::int hoặc ::float8 (tổng điểm dùng ::float8 để không tràn int), vì SUM/COUNT/ROW_NUMBER trả bigint và BigInt làm hỏng JSON.
- userIds là mảng rỗng thì trả [] ngay, như leaderboard-query.ts.

3. Sửa route.ts: giữ nguyên auth, rate limit, Zod, friendIds, try/catch và định dạng phản hồi. Bỏ findMany, Aggregate, isHidden và phần gộp/sắp xếp. Map từng dòng sang rank, maskName(name), avatar, score, wpm, accuracy = Math.round(accuracySum / days), days, isMe. entries là các dòng rank <= limit; me là dòng isMe hoặc null.

4. Test: unit test của route đổi sang mock '@/lib/daily-leaderboard-query', kiểm tham số truyền xuống và cách map phản hồi; luật xếp hạng chuyển sang test tích hợp mới, theo mẫu leaderboard-query.int.test.ts (id có prefix, dọn dữ liệu sau mỗi test, kiểm schema wt_). Commit test riêng, trước commit code.

Không đổi schema: index

## Cách kiểm thử

Trong typing-adventure/: chạy pnpm typecheck, pnpm lint và pnpm test. Với Postgres cục bộ và DATABASE_URL có schema=wt_<slug> đã migrate, chạy pnpm --filter @typing-adventure/web test:integration. Test tích hợp nên giả lập riêng Date (vi.useFakeTimers({ toFake: ['Date'] })) ở một ngày xa để dayKey cố định và không lẫn dữ liệu khác.

## Rủi ro

- SUM, COUNT và ROW_NUMBER trả bigint: quên ép kiểu thì phản hồi JSON lỗi và route trả 500.
- So sánh hideFromLeaderboard bằng <> thay vì IS DISTINCT FROM sẽ loại nhầm mọi người không có khoá này.
- Thiếu COLLATE "C" thì thứ tự khi bằng điểm phụ thuộc collation của DB.
- DB vẫn phải gộp mọi kết quả trong kỳ để tính hạng; phần giảm được là dữ liệu truyền về và việc xử lý trong Node.
- Unit test cũ mock findMany nên phải viết lại; các luật xếp hạng DC-06, DC-07 bỏ khỏi unit test phải có mặt trong test tích hợp.
