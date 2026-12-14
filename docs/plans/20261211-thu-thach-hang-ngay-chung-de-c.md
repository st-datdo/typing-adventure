# Plan: DC · Thử thách hằng ngày chung đề + bảng xếp hạng ngày/tuần theo nhóm tuổi

Trạng thái: draft
Lesson/PR: Hub task 57886a79 (đề xuất "Tìm hiểu thị trường") · L6 TDD

Bối cảnh: chưa có lý do quay lại mỗi ngày. Bảng `/api/leaderboard` hiện lấy điểm do client gửi, mỗi người một đề ngẫu nhiên (`Math.random`), nên so sánh không công bằng. Thử thách ngày: cùng một đề cho mọi người, tính điểm một lần, server tự chấm lại từ log phím. Chỉ cần HTTP nên chạy được cả bản Docker không có Socket.IO.

## Mục tiêu
- Engine có hàm thuần: tính khoá ngày/tuần (giờ Việt Nam UTC+7), sinh đề ngày bằng PRNG có seed (cùng ngày thì cùng đề, không gọi `Math.random`), chấm lại một lượt chơi từ log phím bằng chính `processKeypress` + `calculateResult`.
- DB có bảng `DailyChallengeResult` với unique `(userId, dayKey)`, nên mỗi người chỉ có một kết quả mỗi ngày (lần đầu được tính).
- `POST /api/daily-challenge` nhận log phím, server chấm lại, bỏ qua điểm client gửi, chặn lượt thứ hai trong ngày.
- `GET /api/daily-challenge/leaderboard` trả top N và hạng của mình, theo ngày hoặc tuần (tổng điểm các ngày trong tuần, thưởng người chơi đều), lọc theo nhóm tuổi, phạm vi toàn cầu hoặc bạn bè. Chỉ lộ tên đã che và avatar emoji; ai đặt `settings.hideFromLeaderboard = true` không xuất hiện ở bảng toàn cầu.
- Cố ý không làm UI ở task này (xem Ngoài phạm vi).

## Requirements
| ID | EARS | Test |
|---|---|---|
| DC-01 | WHEN gọi `getDailyKey(date)` / `getWeekDayKeys(dayKey)` THE SYSTEM SHALL trả ngày `YYYY-MM-DD` theo UTC+7 (`2026-12-10T16:59:59Z` → `2026-12-10`, `2026-12-10T17:00:00Z` → `2026-12-11`) và đủ 7 khoá từ thứ Hai đến Chủ nhật của tuần chứa ngày đó (`2026-12-11` → `2026-12-07`…`2026-12-13`; `2026-12-13` vẫn thuộc tuần bắt đầu `2026-12-07`) | `typing-adventure/packages/game-engine/src/__tests__/daily.test.ts` |
| DC-02 | WHEN gọi `getDailyText(dayKey)` THE SYSTEM SHALL trả cùng một chuỗi cho cùng `dayKey` (kể cả khi `Math.random` bị mock trả giá trị khác), gồm đúng `DAILY_WORD_COUNT` (15) từ khác nhau lấy từ `WORDS.easy ∪ WORDS.medium`, nối bằng một dấu cách, và chuỗi của hai ngày liên tiếp khác nhau | `daily.test.ts` |
| DC-03 | WHEN gọi `replayDailyRun(text, keys)` với `keys: { k: string; t: number }[]` THE SYSTEM SHALL trả `GameResult` bằng đúng kết quả của chuỗi `processKeypress` + `calculateResult(state, (tCuối − tĐầu)/1000)` trên state mức `medium` (phím sau khi xong đề bị bỏ qua); IF log không gõ hết đề, `t` giảm dần, hoặc thời gian ≤ 0 THEN trả `null` | `daily.test.ts` |
| DC-04 | WHEN user đã đăng nhập POST `/api/daily-challenge` với `{ keys }` gõ hết đề của `getDailyKey(now)` THE SYSTEM SHALL tạo một `DailyChallengeResult` với `dayKey`, `ageGroup` (lấy từ `user.settings.ageGroup`, mặc định `big`), `wpm`/`accuracy`/`score`/`timeSeconds` do server chấm lại, trả 200 với `data.score` bằng điểm chấm lại kể cả khi body có `score: 999999` | `typing-adventure/apps/web/src/app/api/daily-challenge/__tests__/daily-challenge-post.test.ts` |
| DC-05 | IF POST `/api/daily-challenge` không đăng nhập, hoặc `replayDailyRun` trả `null`, hoặc kết quả chấm lại không qua `checkSessionPlausibility`, hoặc DB báo trùng `(userId, dayKey)` (lỗi `P2002`) THEN THE SYSTEM SHALL trả lần lượt 401 / 400 / 400 / 409 và không ghi kết quả mới | `daily-challenge-post.test.ts` |
| DC-06 | WHEN user đã đăng nhập GET `/api/daily-challenge/leaderboard?period=day\|week&scope=global\|friends&ageGroup=…&limit=…` THE SYSTEM SHALL trả `{ dayKey, period, entries, me }`: entries xếp theo điểm giảm dần (tuần = tổng điểm 7 khoá của `getWeekDayKeys`, kèm `days` số ngày đã chơi), `rank` bắt đầu từ 1, tối đa `limit` (mặc định 20, tối đa 50), chỉ gồm kết quả có `ageGroup` trùng tham số nếu có, `scope=friends` chỉ gồm bạn `ACCEPTED` và chính mình; `me` là dòng của mình (có `rank`) hoặc `null` | `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts` |
| DC-07 | WHERE user có `settings.hideFromLeaderboard === true` THE SYSTEM SHALL loại user đó khỏi `entries` của `scope=global` (trừ khi chính user đó xem) nhưng vẫn hiện ở `scope=friends`; mọi entry chỉ có `rank`, `name` đã che (3 ký tự đầu + `***`), `avatar`, `score`, `wpm`, `accuracy`, `days`, `isMe`, không có `userId`/`email` | `daily-leaderboard.test.ts` |

## Ngoài phạm vi
- UI: trang `/daily`, nút trên SideNav, ghi log phím trong `game-store`, toggle "ẩn khỏi bảng toàn cầu" trong SettingsPanel, i18n key, wrapper `lib/api/daily-challenge.ts`. Để task sau, khi API đã ổn định. Nếu chưa có UI thì người dùng chưa thấy tính năng.
- Chủ đề theo thứ trong tuần (ví dụ thứ Hai là động vật): engine chưa có danh sách từ theo chủ đề, nên đề lấy từ `WORDS.easy ∪ WORDS.medium`.
- Đoạn văn tiếng Việt, đề riêng theo nhóm tuổi. Mọi người cùng một đề, nhóm tuổi chỉ dùng để lọc bảng.
- Tốc độ tối thiểu để lên bảng, XP/huy hiệu tuần, thông báo nhắc chơi.
- Cho người dùng chọn múi giờ: cố định UTC+7.
- Ghi `GameSession`/`UserRecord`/streak/achievement từ lượt daily. Lượt daily không đổi thống kê hiện có.
- Chống gian lận nâng cao bằng log phím (phân tích nhịp gõ). Chỉ dùng `checkSessionPlausibility` có sẵn; dự án không có file `anti-cheat.ts`, phần kiểm tra hợp lý nằm ở `plausibility.ts`.
- Rủi ro đã chấp nhận: log phím giả. Timestamp `t` do client gửi và đề ngày là công khai, nên một script gửi đúng ký tự với `t` cách đều khoảng 61 ms vẫn đạt khoảng 199 WPM và qua `checkSessionPlausibility`. Cách chặn đúng là server phát đề kèm `startedAt` đã ký, rồi buộc `tCuối − tĐầu` ≤ giờ thật trên server. Việc này cần endpoint mới và đổi test DC-04/05, nên để task sau, làm cùng UI.
- Gom nhóm bảng xếp hạng bằng `groupBy`/SQL: route vẫn `findMany` rồi gom trong bộ nhớ, vì test DC-06/07 chỉ mock `findMany`. Đã giảm rủi ro bằng rate limit 30/phút/user và lọc `userId in friendIds` ngay trong DB cho `scope=friends`. Chuyển sang `groupBy` để task sau, khi được sửa test.

## Hành vi không đổi
- `/api/leaderboard` và `/api/sessions` giữ nguyên: test hồi quy `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-plausibility.test.ts`, `typing-adventure/apps/web/src/app/api/__tests__/auth-leaderboard.int.test.ts`.
- `pickWords`, `createInitialState`, `processKeypress`, `calculateResult`, `checkSessionPlausibility` không đổi chữ ký hay hành vi: toàn bộ test engine hiện có (`packages/game-engine/src/__tests__/*`).
- Route settings đã `.passthrough()` nên nhận được `hideFromLeaderboard` mà không phải sửa.
- `daily.ts` không import React/DOM/Node, chỉ import từ module engine.

## File thay đổi
- `typing-adventure/packages/game-engine/src/__tests__/daily.test.ts`: test DC-01..03 (thêm).
- `typing-adventure/apps/web/src/app/api/daily-challenge/__tests__/daily-challenge-post.test.ts`: test DC-04..05, mock `@typing-adventure/db` và `@/lib/auth` theo mẫu `sessions-plausibility.test.ts` (thêm).
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts`: test DC-06..07 (thêm).
- `typing-adventure/packages/game-engine/src/daily.ts`: `DAILY_TZ_OFFSET_MINUTES`, `DAILY_WORD_COUNT`, `getDailyKey`, `getWeekDayKeys`, `getDailyText` (seed FNV-1a + mulberry32, Fisher–Yates một phần), `replayDailyRun`, type `DailyKey` (thêm).
- `typing-adventure/packages/game-engine/src/index.ts`: export các hàm/hằng/type trên (sửa).
- `typing-adventure/packages/db/prisma/schema.prisma`: model `DailyChallengeResult` + quan hệ `User.dailyResults` (sửa).
- `typing-adventure/packages/db/prisma/migrations/20261211153200_daily_challenge/migration.sql`: CREATE TABLE + unique + index + FK cascade (thêm).
- `typing-adventure/apps/web/src/app/api/daily-challenge/route.ts`: POST (thêm).
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/route.ts`: GET (thêm).
- `typing-adventure/apps/web/src/lib/mask-name.ts`: tách `maskName` để route mới dùng chung (thêm).
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`: import `maskName` từ `lib/mask-name.ts` thay cho hàm nội bộ, hành vi giữ nguyên (sửa).

## Interface chạm tới
- Engine (export mới): `getDailyKey(date: Date): string`, `getWeekDayKeys(dayKey: string): string[]`, `getDailyText(dayKey: string): string`, `replayDailyRun(text: string, keys: { k: string; t: number }[]): GameResult | null`, `DAILY_WORD_COUNT`, `DAILY_TZ_OFFSET_MINUTES`, type `DailyKeyEvent`.
- DB:
  ```prisma
  model DailyChallengeResult {
    id          String   @id @default(cuid())
    userId      String
    user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
    dayKey      String
    ageGroup    String   @default("big")
    wpm         Int
    accuracy    Int
    score       Int
    timeSeconds Float
    createdAt   DateTime @default(now())
    @@unique([userId, dayKey])
    @@index([dayKey, ageGroup])
  }
  ```
- HTTP:
  - `POST /api/daily-challenge` body `{ keys: { k: string(len 1), t: number ≥ 0 }[] (1..1000) }`; rate limit 10/phút/user bằng `createRateLimiter`; 200 `ok({ dayKey, wpm, accuracy, score, timeSeconds })`; 400/401/409/429/500 qua `err()`/`unauthorized()`/`tooManyRequests()`.
  - `GET /api/daily-challenge/leaderboard` query `period` (`day` mặc định | `week`), `scope` (`global` mặc định | `friends`), `ageGroup` (`little|kid|big`, tuỳ chọn), `limit` (1..50, mặc định 20); 401 nếu chưa đăng nhập; 200 `ok({ dayKey, period, entries, me })`.
  - Prisma gọi: `user.findUnique({ where:{id}, select:{settings:true} })`, `dailyChallengeResult.create`, `dailyChallengeResult.findMany({ where:{ dayKey:{ in: keys }, ageGroup? }, select:{ userId, score, wpm, accuracy, user:{ select:{ name, avatar, settings } } } })`, `friendship.findMany({ where:{ status:'ACCEPTED', OR:[{initiatorId},{receiverId}] }, select:{ initiatorId, receiverId } })`. Gom nhóm, xếp hạng (điểm giảm, rồi `days` giảm, rồi `userId` tăng) làm trong bộ nhớ.
- Settings JSON: thêm key `hideFromLeaderboard` (boolean), không đổi schema route.
- Env/dependency mới: không.

## Cách kiểm
- `pnpm install` (worktree chưa có `node_modules`) rồi `pnpm --filter @typing-adventure/db db:generate`.
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run daily` và `pnpm --filter @typing-adventure/web exec vitest run daily` đỏ vì chưa có module `../daily` hoặc `../route`. Commit `test(daily): DC-01..DC-07`.
- Vai implementer: hai lệnh trên xanh; `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi) xanh. Commit `feat(daily): DC-01..DC-07`.
- Nếu có DB local: `pnpm --filter @typing-adventure/db db:migrate` áp migration không lỗi. Nếu không có Docker/DB thì ghi rõ là chưa chạy.

## Lịch sử
- v1 2026-12-11 15:32: bản đầu. Thu hẹp đề xuất còn engine + DB + API, UI để task sau. Dùng `dayKey` UTC+7 thay cho cột `date`. Dùng `plausibility.ts` vì repo không có `anti-cheat.ts`.
- 11/12/2026: duyệt
- v2 2026-12-14 09:17: review L7 vòng 1. Thêm rate limit cho GET leaderboard, lọc bạn bè trong DB. Ghi rủi ro log phím giả và việc chưa dùng `groupBy` vào Ngoài phạm vi.
