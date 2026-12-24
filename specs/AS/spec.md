# AS · Đồng bộ huy hiệu giữa client và server

Trạng thái: approved
Lesson/PR: L06 · BACKLOG: không

## Bối cảnh
Huy hiệu chỉ nằm ở localStorage: trang hồ sơ (đọc từ DB) luôn trống, đăng xuất là mất. API `POST /api/achievements/check` không ai gọi và tin nguyên `records`/`history` do client gửi. Server cần tự xét từ DB, client gọi sau khi lưu ván và khi đăng nhập.

## Requirements
AS-0n tương ứng AC-0n trong `docs/plans/20261224-wrapper-va-api-thanh-tich-khon.md`; tên test dùng ID AC.

| ID | EARS | Test |
|---|---|---|
| AS-01 | WHEN người đã đăng nhập gọi POST `/api/achievements/check` và dữ liệu DB đủ điều kiện THE SYSTEM SHALL tạo bản ghi `userAchievement` và trả các id đó trong `newUnlocks`; gọi lại thì không tạo trùng và `newUnlocks` rỗng | `achievements-check.test.ts`, `achievements.int.test.ts` |
| AS-02 | THE SYSTEM SHALL chỉ xét từ DB và bỏ qua `records`, `history`, `totalGames` trong body; IF `goalStreak` không phải số nguyên 0..3650 hoặc JSON hỏng THEN trả 400, không ghi DB; IF chưa đăng nhập THEN trả 401; IF quá 60 lần/phút/user THEN trả 429 | `achievements-check.test.ts` |
| AS-03 | WHEN client khai `goalStreak` THE SYSTEM SHALL dùng `min(goalStreak, maxDayStreak trong DB)` để xét `goal_3`, `goal_7` | `achievements-check.test.ts` |
| AS-04 | WHEN đăng nhập THE SYSTEM SHALL gọi check rồi GET `/api/achievements` và thay danh sách cục bộ bằng đúng các huy hiệu đã mở trên server | `achievement-sync.test.ts`, `records-store-achievements.test.ts`, `achievements-sync.spec.ts` |
| AS-05 | WHEN lưu ván thành công THE SYSTEM SHALL gọi check đúng 1 lần sau POST `/api/sessions`; IF lưu lỗi THEN không gọi; khách không gọi API thành tích nhưng vẫn mở huy hiệu cục bộ | `achievement-sync.test.ts`, `achievements-sync.spec.ts` |
| AS-06 | IF phản hồi về sau khi store đã bị xoá (đăng xuất, đổi hồ sơ con) hoặc check/GET lỗi THEN THE SYSTEM SHALL không ghi gì vào store; danh sách không có id trùng | `achievement-sync.test.ts`, `records-store-achievements.test.ts` |
| AS-07 | WHEN GET `/api/users/[id]` THE SYSTEM SHALL trả huy hiệu vừa được cấp qua check | `achievements.int.test.ts` |

## goalStreak: quy tắc và rủi ro chấp nhận
- Chuỗi mục tiêu hằng ngày chỉ có ở client, server không kiểm chứng được hoàn toàn. Server chỉ nhận lời khai trong trần là chuỗi ngày chơi dài nhất ở DB (`maxDayStreak`).
- Rủi ro còn lại: người thật sự chơi đủ 3 hoặc 7 ngày liên tiếp có thể khai đạt mục tiêu dù chưa đạt. Chấp nhận được vì huy hiệu không ảnh hưởng xếp hạng.
- DB tính ngày theo UTC, mục tiêu tính theo giờ máy, nên `goal_3`/`goal_7` có thể được cấp trễ. Huy hiệu mục tiêu mở cục bộ mà server chưa nhận sẽ mất ở lần nạp lại.
- `dayStreak` đưa vào engine cũng là `maxDayStreak`, để người từng đạt chuỗi ngày được cấp bù.

## Ngoài phạm vi
- Chống gian lận cho kết quả ván gửi vào `/api/sessions`.
- Gộp huy hiệu khách đạt trước khi đăng nhập: danh sách server thay thế, giống records và history.
- Đổi schema, đổi điều kiện huy hiệu trong `game-engine`.

## Hành vi không đổi
- Huy hiệu vẫn mở cục bộ ngay khi xong ván — test hồi quy: `record-finished-game.test.ts`.
- `unlockAchievements` khử trùng và giữ thứ tự — test hồi quy: `records-store.test.ts`.

## Lịch sử
- v1 2026-12-24 16:48: bản đầu, approved.
