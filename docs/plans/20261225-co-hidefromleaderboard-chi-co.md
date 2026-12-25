# Cờ hideFromLeaderboard chỉ có tác dụng ở thử thách ngày và không có công tắc nào để bật

## File thay đổi

- `docs/plans/20261225-an-khoi-bang-xep-hang.md`
- `typing-adventure/apps/web/src/lib/leaderboard-query.ts`
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`
- `typing-adventure/apps/web/src/lib/settings-schema.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`
- `typing-adventure/apps/web/src/stores/settings-store.ts`
- `typing-adventure/apps/web/src/components/settings/HideFromLeaderboardField.tsx`
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/components/settings/__tests__/HideFromLeaderboardField.test.tsx`
- `typing-adventure/apps/web/src/stores/__tests__/settings-hide-leaderboard.test.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-schema-contract.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-hide-leaderboard.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/leaderboard-hidden.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Bảng cài đặt có công tắc "Ẩn khỏi bảng xếp hạng", đủ chữ tiếng Việt và tiếng Anh, trạng thái chọn khớp giá trị trong store. | HideFromLeaderboardField.test.tsx: render View với lang vi và en, value true và false, isLoggedIn true; kiểm nhãn, gợi ý và thuộc tính checked. Đọc SettingsPanel.tsx xác nhận có gắn component. pnpm typecheck qua. |
| AC-02 | Khi chưa đăng nhập, công tắc bị khoá, hiện không chọn và có câu báo cần đăng nhập. | HideFromLeaderboardField.test.tsx: render View với isLoggedIn false, value true; checkbox có disabled, không có checked, và có chữ hideLeaderboardLogin. |
| AC-03 | Đã đăng nhập, bật công tắc thì giá trị được gửi lên server; tải lại trang thì nạp lại đúng giá trị. Server không có khoá này thì giá trị là false, kể cả khi máy đang giữ true. | settings-hide-leaderboard.test.ts (store): sau 300ms updateSettings được gọi với { hideFromLeaderboard: true }; loadFromServer với true cho true, với {} hoặc giá trị rác cho false; clearAll đưa về false. |
| AC-04 | PUT /api/users/me/settings lưu hideFromLeaderboard kiểu boolean và trả 400, không ghi DB, khi giá trị không phải boolean. | settings-hide-leaderboard.test.ts (route): body true và false trả 200 và có trong data ghi vào prisma.user.update; body "yes" trả 400 và update không được gọi. |
| AC-05 | Người đã ẩn không xuất hiện ở /api/leaderboard với period all, weekly và daily; meta.total không tính họ; phân trang không bị hụt dòng và rank liên tục. | leaderboard-hidden.int.test.ts: tạo một người ẩn điểm cao nhất và hai người không ẩn, có ván hôm nay; với từng period kiểm danh sách không có người ẩn, total chỉ tăng 2 so với trước khi tạo, limit=1 với offset 0 và 1 trả đúng hai người không ẩn với rank 1 và 2 (dùng điểm rất cao như leaderboard-query.int.test.ts). |
| AC-06 | Chỉ giá trị boolean true mới ẩn: người có settings rỗng, false hoặc chuỗi "true" vẫn hiện ở bảng chung. | leaderboard-hidden.int.test.ts: tạo ba người với ba kiểu settings đó và kiểm cả ba đều có trong kết quả. |
| AC-07 | Bảng bạn bè /api/leaderboard/friends giữ hành vi cũ, vẫn hiện bạn đã ẩn và chính mình khi đã ẩn. | leaderboard-hidden.int.test.ts: người xem và một bạn ACCEPTED đều bật ẩn, cả hai vẫn có trong kết quả. leaderboard-routes.test.ts và leaderboard-query.int.test.ts hiện có vẫn qua. |

## Vấn đề

API xếp hạng thử thách ngày đọc `settings.hideFromLeaderboard` để ẩn người chơi khỏi bảng chung. Nhưng `findBestSessions` và `countRankedUsers` của bảng xếp hạng chính không xét cờ này, nên người đã ẩn vẫn hiện ở đó. Settings store, SettingsPanel và schema của API cài đặt cũng không khai báo cờ, nên người dùng không có chỗ nào trong bảng cài đặt để bật. Tên cờ hứa ẩn khỏi bảng xếp hạng nhưng thực tế chỉ áp dụng cho một bảng.

## Cách làm

Viết plan `docs/plans/20261225-an-khoi-bang-xep-hang.md` theo `_template.md`, đánh dấu approved. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Truy vấn (`lib/leaderboard-query.ts`)
- Thêm `excludeHidden?: boolean` vào `RankedFilter`, và thêm vào Pick của `countRankedUsers`.
- Khi bật, `buildWhere` thêm điều kiện: `NOT EXISTS (SELECT 1 FROM "User" h WHERE h."id" = "GameSession"."userId" AND h."settings" @> '{"hideFromLeaderboard": true}'::jsonb)`. Chỉ boolean `true` mới ẩn, khớp với `isHidden` của bảng thử thách ngày. Thiếu khoá, `false` hoặc chuỗi "true" thì vẫn hiện.
- Điều kiện phải nằm trong CTE `best`, trước LIMIT/OFFSET, để trang không bị hụt dòng và rank liên tục. Giữ nguyên `DISTINCT ON ("userId")` và `COUNT(DISTINCT "userId")` vì test hiện có so khớp chuỗi này.

2. `api/leaderboard/route.ts`: truyền `excludeHidden: true` cho cả `findBestSessions` và `countRankedUsers`. KHÔNG sửa `api/leaderboard/friends/route.ts`: bảng bạn bè không truyền cờ nên giữ hành vi cũ. KHÔNG sửa route thử thách ngày, vì route đó đã lọc đúng và đang có phiếu khác làm.

3. Schema cài đặt: thêm `hideFromLeaderboard: z.boolean().optional()`. Phiếu 8fe56baa chuyển schema sang `lib/settings-schema.ts`, nên thêm ở đó. Nếu khoá đã được khai báo sẵn thì giữ, không khai báo trùng. Chỉ khi file đó chưa tồn tại mới thêm vào `api/users/me/settings/route.ts`.

4. `stores/settings-store.ts`
- Thêm state `hideFromLeaderboard` (mặc định `false`) và `setHideFromLeaderboard` theo mẫu `setLockGamesUntilGoal`: set, rồi `settingsSync.push` khi đã đăng nhập.
- Trong `loadFromServer` luôn gán `hideFromLeaderboard: s.hideFromLeaderboard === true`, kể cả khi server không có khoá. Đây là cài đặt riêng tư nên phải phản ánh đúng server, không giữ giá trị của khách hay hồ sơ trước.

5. Giao diện
- Tạo `components/settings/HideFromLeaderboardField.tsx` gồm `HideFromLeaderboardFieldView` (props `lang`, `value`, `isLoggedIn`, `onChange`) và component nối store, t

## Cách kiểm thử

Trong typing-adventure/: chạy `pnpm --filter @typing-adventure/db db:generate`, `pnpm typecheck`, `pnpm lint`, `pnpm test`. Test tích hợp cần DB local với schema dạng wt_<slug> (tạo bằng scripts/wt-new.sh), rồi chạy `pnpm --filter @typing-adventure/web test:integration`.

Kiểm tay: đăng nhập tài khoản đã có ván, mở Cài đặt, bật "Ẩn khỏi bảng xếp hạng", chờ khoảng 1 giây rồi tải lại trang: công tắc vẫn bật. Mở trang Bảng xếp hạng: tên không còn ở cả ba kỳ. Đăng nhập bằng một người bạn: vẫn thấy ở bảng bạn bè. Tắt công tắc: tên hiện lại. Đăng xuất: công tắc bị khoá và có câu báo cần đăng nhập.

## Rủi ro

- Nhiều phiếu đang chạy sửa cùng settings-store.ts, SettingsPanel.tsx, vi.ts, en.ts; phiếu ba3baff4 sửa cùng api/leaderboard/route.ts. Chỉ thêm dòng, không sắp xếp lại, và giữ phần của phiếu kia khi gộp.
- Phiếu 8fe56baa đổi nơi đặt schema và có test hợp đồng giữa store với schema. Nếu test đó liệt kê khoá cứng thì cập nhật trong commit `test:`; nếu tự suy ra từ store thì không cần sửa.
- Quên truyền excludeHidden ở một trong hai lời gọi sẽ làm total lệch danh sách; test tích hợp kiểm cả hai.
- Lọc theo JSON trong bảng User tốn thêm một phép anti-join, chấp nhận được với quy mô hiện tại. Không thêm index hay migration.
- Người đã ẩn vẫn thấy chính mình ở bảng thử thách ngày (hành vi có sẵn), còn ở bảng chính thì không, vì API bảng chính là công khai và không biết người xem.
