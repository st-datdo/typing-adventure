# Huy hiệu perfect, cps_5, combo_50, 3 sao mở được bằng văn bản tự nhập 2 ký tự, trái luật ván luyện tập

## File thay đổi

- `docs/plans/20261229-huy-hieu-bo-van-luyen-tap.md`
- `typing-adventure/packages/game-engine/src/achievements.ts`
- `typing-adventure/packages/game-engine/src/__tests__/achievements.test.ts`
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/achievements.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | checkAchievements không trả về perfect, three_star_all, combo_50, cps_5 khi history chỉ có ván practice: true, dù số liệu đủ điều kiện (accuracy 100, 3 sao đủ ba level, maxCombo 50, cps 5). | Test Vitest trong packages/game-engine/src/__tests__/achievements.test.ts; chạy `pnpm --filter @typing-adventure/game-engine exec vitest run achievements`. |
| AC-02 | Cùng số liệu đó ở ván thường (không có practice) thì cả bốn huy hiệu vẫn mở, kể cả khi history có lẫn ván luyện tập. Riêng three_star_all không mở nếu một level chỉ đạt 3 sao nhờ ván luyện tập. | Test Vitest trong achievements.test.ts của game-engine, cùng lệnh trên. |
| AC-03 | Ván luyện tập vẫn được tính cho huy hiệu số ván và chuỗi ngày: recordFinishedGame với isPractice = true, accuracy 100 mở first_game nhưng không mở perfect; ván luyện tập nối chuỗi lên 3 ngày thì mở streak_3. | Test trong apps/web/src/lib/__tests__/record-finished-game.test.ts, đặt sẵn dayStreak 2 và lastPlayDate là hôm qua cho ca streak_3; chạy `pnpm --filter @typing-adventure/web exec vitest run record-finished-game`. |
| AC-04 | POST /api/achievements/check không mở bốn huy hiệu khi user chỉ có ván gameMode custom hoặc weakPractice; vẫn mở khi có ván thường đủ điều kiện, kể cả khi có ván luyện tập số liệu cao hơn (ví dụ custom cps 9 và classic cps 5 vẫn mở cps_5). | Test mock Prisma trong achievements-check.test.ts, `matches` hỗ trợ notIn; chạy `pnpm --filter @typing-adventure/web exec vitest run achievements-check`. |
| AC-05 | Cả 6 truy vấn bằng chứng đều có điều kiện gameMode notIn custom và weakPractice trong where; số truy vấn và các cột select không đổi. | Kiểm `where` truyền vào findFirst trong nhóm 'session queries' của achievements-check.test.ts, cùng lệnh trên. |
| AC-06 | Huy hiệu đã mở không bị thu hồi: user đã có perfect trong UserAchievement và chỉ có ván luyện tập thì sau khi gọi check, perfect vẫn còn, và newUnlocks không lặp lại perfect. | Test trong achievements-check.test.ts: nạp sẵn perfect vào db.achievements, gọi check rồi kiểm danh sách vẫn còn đúng một perfect. |
| AC-07 | Có test tích hợp trên Postgres thật: user chỉ có ván custom và weakPractice đủ điều kiện thì check không mở bốn huy hiệu; thêm các ván classic đủ điều kiện thì mở đủ bốn. | Đọc ca mới trong achievements.int.test.ts và chạy typecheck của web. Nếu có DATABASE_URL thì chạy riêng file này bằng cấu hình test:integration; nếu không có thì ghi rõ là chưa chạy, hành vi đã được kiểm bằng test mock ở trên. |

## Vấn đề

Ván luyện tập (custom, weakPractice) đã bị loại khỏi kỷ lục và bảng xếp hạng qua isPracticeSession, nên huy hiệu WPM không tính các ván này. Nhưng bốn huy hiệu perfect, three_star_all, combo_50 và cps_5 trong achievements.ts xét toàn bộ history mà không nhìn cờ practice. Phía server, SESSION_EVIDENCE_QUERIES cũng tìm ván tốt nhất mà không lọc gameMode. Văn bản tự nhập chỉ cần 2 ký tự là chơi được, nên bé gõ đúng "ab" là có huy hiệu chính xác 100%. Hai nhóm huy hiệu đang theo hai luật khác nhau.

## Cách làm

1. Viết `docs/plans/20261229-huy-hieu-bo-van-luyen-tap.md` theo `docs/plans/_template.md`, trạng thái approved.

2. Commit `test:` trước, chỉ gồm file test (xem các tiêu chí). Commit `feat:` sau, không sửa file test. Không thêm comment vào code.

3. Engine, `achievements.ts`: trong `checkAchievements`, tính một lần `const rankedHistory = history.filter((g) => !g.practice)` rồi gọi `ach.check(records, rankedHistory)`. Không sửa từng `check` trong `ACHIEVEMENTS`: chỉ bốn huy hiệu kỹ năng đọc history, và test AC-05 ở web dựa vào `check.length >= 2`. Huy hiệu số ván, chuỗi ngày, mục tiêu đọc `records` nên không đổi. Không đổi chữ ký hàm hay type public.

4. Server, `achievement-evidence.ts`: tạo hằng `PRACTICE_MODES = SESSION_MODES.filter(isPracticeSession)` từ `@typing-adventure/game-engine`, không chép tay chuỗi 'custom'/'weakPractice'. Thêm điều kiện `gameMode: { notIn: PRACTICE_MODES }` ở một chỗ duy nhất là `findTopSession` (gộp vào `where`), để cả 6 truy vấn đều được lọc. Phải lọc trong truy vấn, không lọc sau `findFirst`: nếu không, một ván luyện tập điểm cao nhất sẽ che mất ván thường đủ điều kiện. Giữ nguyên `SESSION_SELECT` và số truy vấn.

5. `achievements-check.test.ts`: hàm `matches` giả lập hiện chỉ so sánh bằng, cần hiểu thêm `{ notIn: [...] }`. Cập nhật các `where` mong đợi (AC-02, AC-03, `byStars`) để có điều kiện `gameMode`.

6. `achievements.int.test.ts`: thêm ca dùng user riêng (cho id trong mock auth đổi được, dọn cả user mới), giữ nguyên ca cũ.

Không cần sửa `record-finished-game.ts` (đã ghi `practice: true`), `sessions/route.ts`, `session-mode.ts`, `custom-text.ts`. Không thêm migration, không xoá bản ghi `UserAchievement` nào.

## Cách kiểm thử

Trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/game-engine exec vitest run achievements`
2. `pnpm --filter @typing-adventure/web exec vitest run achievements-check record-finished-game`
3. `pnpm typecheck` (nếu Prisma client chưa có thì chạy `pnpm --filter @typing-adventure/db db:generate` trước)
4. Có `DATABASE_URL` thì chạy riêng `achievements.int.test.ts` bằng cấu hình của `test:integration`; không có thì bỏ qua và ghi rõ trong báo cáo.

## Rủi ro

- Test cũ so khớp chính xác `where` ({ userId: 'u1' }) sẽ đỏ nếu không cập nhật cùng `matches`; đây là thay đổi hợp đồng có chủ ý.
- Ván tự nhập lưu trước khi có gameMode custom nằm dưới classic nên không phân biệt được, vẫn được tính. Chấp nhận, không sửa dữ liệu cũ.
- Khi đăng nhập, danh sách huy hiệu trên máy vốn được thay bằng danh sách của server. Huy hiệu khách mở ở máy mà server chưa lưu vẫn theo cơ chế sẵn có này; phiếu không đổi nó.
- Thêm điều kiện notIn không đổi cách dùng index theo userId, nên không cần index mới.
