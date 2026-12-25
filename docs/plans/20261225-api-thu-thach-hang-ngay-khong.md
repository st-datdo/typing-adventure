# API thử thách hằng ngày không ai gọi: thiếu wrapper và màn chơi nên người dùng không thấy tính năng

## File thay đổi

- `docs/plans/20261225-man-choi-thu-thach-ngay.md`
- `typing-adventure/apps/web/src/lib/daily-ticket.ts`
- `typing-adventure/apps/web/src/lib/daily-challenge-errors.ts`
- `typing-adventure/apps/web/src/lib/daily-run.ts`
- `typing-adventure/apps/web/src/lib/__tests__/daily-ticket.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/daily-run.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/daily-challenge-i18n.test.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/route.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/start/route.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/__tests__/daily-challenge-post.test.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/start/__tests__/daily-challenge-start.test.ts`
- `typing-adventure/apps/web/src/lib/api/daily-challenge.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/lib/api/__tests__/daily-challenge.test.ts`
- `typing-adventure/apps/web/src/app/(social)/daily/page.tsx`
- `typing-adventure/apps/web/src/components/daily/DailyChallenge.tsx`
- `typing-adventure/apps/web/src/components/daily/DailyLeaderboard.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/styles/social.css`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/daily-challenge.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Server từ chối (400, không ghi DB) log phím có thời lượng dài hơn thời gian thật từ lúc phát đề; log có thời lượng bằng hoặc ngắn hơn thì được chấm và lưu như cũ. | daily-challenge-post.test.ts với đồng hồ giả: phát vé tại NOW, tăng giờ ít hơn thời lượng log 1 ms thì 400 và create không được gọi; tăng đúng bằng thời lượng thì 200. Các assertion DC-04/05 cũ vẫn còn và xanh. |
| AC-02 | Vé phát đề gắn với user và ngày: thiếu vé, vé bị sửa, vé của user khác, vé có giờ phát ở tương lai hoặc quá 30 phút đều bị từ chối 400; thiếu AUTH_SECRET thì trả 500, không phát vé. Lượt bắt đầu trước nửa đêm giờ Việt Nam và nộp sau nửa đêm được lưu vào ngày ghi trong vé. | daily-ticket.test.ts và daily-challenge-post.test.ts chạy từng trường hợp; daily-challenge-start.test.ts kiểm 401, 200 kèm { dayKey, ticket }, 409 khi đã có kết quả trong ngày, 500 khi thiếu AUTH_SECRET. |
| AC-03 | lib/api có startDailyChallenge, submitDailyChallenge, getDailyLeaderboard, xuất qua lib/api/index.ts và gọi đúng method, đường dẫn, body, query; component không gọi fetch trực tiếp. | lib/api/__tests__/daily-challenge.test.ts import từ lib/api/index.ts với fetch giả; đọc code components/daily để chắc không có fetch. |
| AC-04 | Ở /daily, user nhóm big đã đăng nhập bấm Bắt đầu, gõ đề của getDailyText(dayKey), gõ xong thì log phím (gồm cả phím sai) được nộp đúng một lần kèm vé, và điểm hiển thị là điểm server trả về. Nộp lỗi mạng hoặc 5xx thì có nút Nộp lại gửi cùng log và vé. | daily-run.test.ts: log của lượt có phím sai chạy qua replayDailyRun khác null và khớp số phím đúng/sai. e2e daily-challenge.spec.ts chặn /api/* bằng page.route: kiểm body POST, số lần gọi, điểm hiển thị, và luồng 500 rồi nộp lại. |
| AC-05 | Khi start hoặc submit trả 409, trang hiện thông báo đã chơi hôm nay, không hiện lỗi chung và không cho gõ tiếp; bảng xếp hạng vẫn hiện. | e2e daily-challenge.spec.ts với hai ca: 409 từ start và 409 từ submit. |
| AC-06 | Bảng xếp hạng đổi được ngày/tuần và toàn cầu/bạn bè, mỗi lần đổi gọi API đúng period và scope; dòng của mình được đánh dấu, và vẫn hiện bên dưới khi hạng nằm ngoài danh sách trả về. | e2e daily-challenge.spec.ts: bấm từng tab, kiểm query của request và nội dung bảng; ca me không có trong entries phải thấy đúng một dòng lb-row--me. |
| AC-07 | SideNav chỉ hiện lối vào /daily khi nhóm tuổi được dùng tính năng xã hội (big hoặc chưa chọn), nhóm kid không thấy; kid mở thẳng /daily thấy thông báo không dùng được, khách thấy lời mời đăng nhập, cả hai không gọi API daily. Mọi chữ mới có đủ vi và en. | e2e daily-challenge.spec.ts với ageGroup big, kid và phiên khách, có ca lang en; daily-challenge-i18n.test.ts kiểm mọi khoá tiền tố dc có trong cả hai từ điển và không rỗng; pnpm typecheck xanh. |

## Vấn đề

POST /api/daily-challenge và GET /api/daily-challenge/leaderboard đã có cùng bảng DailyChallengeResult và các hàm engine sinh đề, chấm lại. Tuy vậy lib/api không có wrapper, SideNav không có lối vào và không có trang chơi. Kế hoạch gốc cố ý để phần giao diện cho task sau, và ghi rõ rủi ro log phím giả cần xử lý cùng lúc với giao diện. Hiện dự án phải bảo trì API, bảng và test mà người dùng không nhận được gì.

## Cách làm

Phạm vi: nối API sẵn có với giao diện `/daily` và thêm vé phát đề có chữ ký. Không đổi schema, không thêm dependency, không thêm biến môi trường, không sửa package.json, middleware.ts hay route leaderboard (phiếu c7fb6135 đang sửa route đó).

0. Viết `docs/plans/20261225-man-choi-thu-thach-ngay.md` theo `_template.md`, trạng thái approved, ID DCU-01..07 khớp thứ tự tiêu chí. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Vé phát đề: `lib/daily-ticket.ts` (chỉ server import, dùng `node:crypto`).
- `issueDailyTicket({ userId, dayKey, issuedAt })` trả `base64url(JSON payload).chữ ký`. Chữ ký là HMAC-SHA256, khoá `process.env.AUTH_SECRET` đọc lúc gọi, message có tiền tố `daily-ticket:v1:`.
- `verifyDailyTicket(ticket, userId, now)` trả `{ dayKey, issuedAt }` hoặc `null`. So chữ ký bằng `timingSafeEqual` sau khi kiểm độ dài; kiểm payload bằng Zod; từ chối khi khác userId, `issuedAt > now`, hoặc cũ hơn `DAILY_TICKET_MAX_AGE_MS` = 30 phút.
- Thiếu AUTH_SECRET thì throw, route trả 500 với thông báo chung. Không dùng khoá mặc định.

2. `POST /api/daily-challenge/start` (route mới, không có input): `getSessionUser` → 401; rate limit 10/phút/user; `dayKey = getDailyKey(new Date())`; `dailyChallengeResult.findUnique` theo `userId_dayKey`, đã có thì `err(DAILY_ALREADY_PLAYED, 409)`; chưa có thì `ok({ dayKey, ticket })`. Bọc try/catch.

3. Sửa `POST /api/daily-challenge`: schema thêm `ticket: z.string().min(1).max(1000)`.
- Vé sai hoặc hết hạn: 400 `DAILY_TICKET_INVALID`.
- Thời lượng log = `t` cuối trừ `t` đầu của toàn bộ `keys`; lớn hơn `Date.now() - issuedAt` thì 400. Không cộng dung sai: độ trễ mạng và thời gian bé đọc đề đã là khoảng đệm.
- Chấm theo `dayKey` trong vé, để lượt bắt đầu trước nửa đêm vẫn nộp được.
- Giữ nguyên replay, plausibility, P2002 → 409. Hằng thông báo lỗi đặt ở `lib/daily-challenge-errors.ts` để server và client dùng chung.
- Cập nhật test DC-04/05 để gửi vé: đặt AUTH_SECRET giả bằng `vi.stubEnv`

## Cách kiểm thử

Chạy trong `typing-adventure/`:
1. `pnpm install`, rồi `pnpm --filter @typing-adventure/db db:generate`.
2. `pnpm --filter @typing-adventure/web exec vitest run daily` và `pnpm --filter @typing-adventure/game-engine exec vitest run daily`.
3. `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi).
4. `set -a && . ../.wt-env && set +a`, rồi `pnpm --filter @typing-adventure/web test:e2e daily-challenge kr-sidenav`. Spec daily giả lập phiên và API bằng page.route như `achievements-sync.spec.ts`, nên không cần dữ liệu DB.
5. Nếu có DB local và AUTH_SECRET: `pnpm --filter @typing-adventure/web dev:ws`, đăng nhập, chọn nhóm big, mở Menu, vào thử thách ngày, chơi hết một lượt. Tải lại trang, bấm Bắt đầu phải thấy thông báo đã chơi hôm nay. Đổi các tab bảng xếp hạng; xem ở bề ngang 375px và ở tiếng Anh.
Nếu không có DB thì ghi rõ bước 5 chưa chạy.

## Rủi ro

- Vé chỉ chặn log khai dài hơn thời gian thật. Script chờ đủ vài giây rồi gửi log giả nhịp đều dưới 200 WPM vẫn qua được, vì đề là công khai. Đây là đúng mức tiêu chí yêu cầu; phân tích nhịp gõ nằm ngoài phạm vi, cần ghi vào plan.
- POST đổi hợp đồng: `ticket` thành bắt buộc. Hiện không có client nào gọi nên không ai bị ảnh hưởng, nhưng test cũ phải sửa theo.
- User xin được nhiều vé trong ngày và có thể xem trước đề rồi bỏ lượt. Chấp nhận: chỉ kết quả nộp đầu tiên được lưu.
- Nhiều phiếu đang chạy sửa SideNav.tsx, vi.ts, en.ts, lib/api/index.ts. Chỉ thêm dòng, không sắp xếp hay format lại phần khác, để dễ gộp.
- Phiếu 4193c2de sửa daily.ts và có thể đổi cách tạo state; lib/daily-run.ts phải khớp với replayDailyRun ở thời điểm làm, test DCU-04 bắt được nếu lệch.
- Phiếu c7fb6135 sửa route leaderboard; giao diện dựa vào dạng phản hồi { dayKey, period, entries, me } hiện có.
- Bộ gõ tiếng Việt đang bật có thể biến phím thành ký tự có dấu và tính là phím sai, giống các màn gõ hiện tại.
- Công tắc ẩn khỏi bảng toàn cầu trong Cài đặt chưa có; không làm ở phiếu này. Tên trên bảng vẫn được API che.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/components/daily/__tests__/daily-views.test.tsx`
