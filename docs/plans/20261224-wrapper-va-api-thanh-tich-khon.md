# Wrapper và API thành tích không ai gọi: huy hiệu không lên server, trang hồ sơ luôn trống

## File thay đổi

- `specs/AS/spec.md`
- `docs/plans/20261224-dong-bo-huy-hieu.md`
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`
- `typing-adventure/apps/web/src/lib/achievement-sync.ts`
- `typing-adventure/apps/web/src/lib/__tests__/achievement-sync.test.ts`
- `typing-adventure/apps/web/src/lib/api/achievements.ts`
- `typing-adventure/apps/web/src/app/api/achievements/check/route.ts`
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/achievements.int.test.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`
- `typing-adventure/apps/web/src/stores/__tests__/records-store-achievements.test.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/e2e/achievements-sync.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Người dùng đã đăng nhập có dữ liệu trong DB đủ điều kiện thì POST /api/achievements/check tạo bản ghi userAchievement tương ứng và trả các id đó trong newUnlocks; gọi lại lần hai không tạo bản ghi trùng và newUnlocks rỗng. | achievements-check.test.ts (mock prisma) kiểm dữ liệu truyền vào createMany và lần gọi khi đã mở; achievements.int.test.ts kiểm bản ghi thật khi có DB. |
| AC-02 | Server chỉ tính từ DB: body khai khống records.totalGames, history hoặc totalGames không mở được huy hiệu nào; goalStreak sai kiểu hoặc âm trả 400 và không ghi DB; chưa đăng nhập trả 401. | achievements-check.test.ts: DB rỗng cùng body khai totalGames 100 → newUnlocks rỗng, createMany không được gọi; thêm ca goalStreak -1, goalStreak dạng chuỗi và ca không có session. |
| AC-03 | goalStreak client gửi bị chặn trần bởi maxDayStreak trong DB: khai 7 khi maxDayStreak là 3 chỉ mở goal_3, khai 7 khi maxDayStreak là 0 không mở goal_3 hay goal_7. Quy tắc và rủi ro còn lại được ghi trong specs/AS/spec.md. | Hai ca trong achievements-check.test.ts; đọc specs/AS/spec.md thấy mục về goalStreak. |
| AC-04 | Khi đăng nhập lại sau khi store đã bị xoá, danh sách huy hiệu trong records-store bằng đúng các huy hiệu đã mở trên server, và lưới thành tích hiện chúng ở trạng thái đã mở. | achievement-sync.test.ts: clearUserLocalStores rồi syncAchievementsOnLogin với API giả; e2e achievements-sync.spec.ts giả session và API, mở Cài đặt → Thành tích, đếm thẻ .ach--unlocked. |
| AC-05 | Sau khi ván chơi của người đã đăng nhập lưu thành công, client gọi check đúng sau POST /api/sessions; lưu thất bại thì không gọi check cho ván đó. Khách chưa đăng nhập không gọi API thành tích nhưng vẫn mở first_game cục bộ. | e2e achievements-sync.spec.ts dùng page.route ghi thứ tự request cho ba ca: đăng nhập lưu được, đăng nhập lưu lỗi, khách. Lần check lúc nạp trang được tách riêng khi đếm. |
| AC-06 | Phản hồi đồng bộ về muộn sau khi đăng xuất hoặc đổi hồ sơ con không ghi huy hiệu vào store; check hoặc GET lỗi thì huy hiệu cục bộ giữ nguyên; danh sách không có id trùng. | achievement-sync.test.ts với promise treo rồi gọi clearUserLocalStores trước khi resolve, cùng ca API trả success false; records-store-achievements.test.ts kiểm khử trùng. |
| AC-07 | GET /api/users/[id], nguồn dữ liệu của trang /profile/[id], trả huy hiệu vừa được cấp qua check. | achievements.int.test.ts: tạo user, userRecord và gameSession, gọi check rồi gọi GET users/[id], thấy achievementId tương ứng. Nếu không có DB cục bộ, đọc code route và trang để xác nhận cùng dùng bảng userAchievement. |

## Vấn đề

`checkAchievementsApi` và `getAchievements` chỉ được khai báo và re-export ở `lib/api`; không thấy nơi gọi trong các màn chơi, cài đặt, hồ sơ và hook đồng bộ đã đọc (chưa grep được toàn repo). `useGameEngine` chỉ ghi huy hiệu vào `records-store` (localStorage), `loadFromServer` không nạp `unlockedAchievements`, còn `clearUserLocalStores` xoá sạch khi đăng xuất hoặc đổi hồ sơ con. Trong khi đó trang hồ sơ đọc huy hiệu từ DB. Ngoài ra `POST /api/achievements/check` tin nguyên `records`/`history` client gửi, không validate Zod như quy ước, nên không thể nối vào nguyên trạng.

## Cách làm

Mục tiêu: server tự xét huy hiệu từ DB, client gọi sau khi lưu ván và khi đăng nhập. Không đổi schema, không thêm dependency, không sửa `useGameEngine.ts` hay trang hồ sơ (trang này đã đọc đúng từ DB qua `/api/users/[id]`).

0. Viết `specs/AS/spec.md` theo `specs/_template.md` (ID AS-01...) và `docs/plans/20261224-dong-bo-huy-hieu.md` theo `_template.md`, trạng thái `approved`. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. `lib/achievement-evidence.ts` (server): hàm `loadAchievementEvidence(userId, claimedGoalStreak)` trả `{ records, history }` cho engine.
 - `records` lấy từ `prisma.userRecord.findUnique`; không có bản ghi thì mọi số bằng 0. `dayStreak` truyền vào engine là `maxDayStreak`, để người từng đạt chuỗi ngày được cấp bù.
 - `goalStreak = Math.min(claimedGoalStreak, maxDayStreak)`. Ghi rõ trong spec: chuỗi mục tiêu chỉ có ở client, server không kiểm chứng được hoàn toàn nên chỉ nhận lời khai trong trần là chuỗi ngày chơi dài nhất ở DB; đây là rủi ro chấp nhận được.
 - `history` không tải mọi ván. Dùng `Promise.all` các `gameSession.findFirst` lọc theo `userId`: ván accuracy cao nhất, maxCombo cao nhất, cps cao nhất, và với mỗi level easy/medium/hard ván có stars cao nhất. Bỏ null, đổi sang `HistoryEntry`. Không chép ngưỡng huy hiệu ra ngoài engine, luôn gọi `checkAchievements`.

2. `api/achievements/check/route.ts`: `getSessionUser` → `unauthorized()`; rate limit theo user bằng `createRateLimiter` (60 lần/phút) → `tooManyRequests`; đọc JSON lỗi thì trả 400; Zod `safeParse` với `{ goalStreak: int, min 0, max 3650, default 0 }`, lỗi trả `err(parsed.error.errors[0].message)`. Các trường lạ như `records`, `history`, `totalGames` bị bỏ qua hoàn toàn. Lấy huy hiệu đã mở, nạp evidence, gọi `checkAchievements`, `createMany` với `skipDuplicates`, trả `ok({ newUnlocks })`. Giữ try/catch, không lộ lỗi DB.

3. `lib/api/achievements.ts`: đổi thành `checkAchievementsApi(goalStreak: number)`, body chỉ có `{ goalStreak 

## Cách kiểm thử

Trong `typing-adventure/`: chạy `pnpm --filter @typing-adventure/db db:generate`, `pnpm typecheck`, `pnpm lint`, `pnpm test`. Có DB trong worktree thì chạy `pnpm --filter @typing-adventure/web test:integration`. Chạy `pnpm --filter @typing-adventure/web test:e2e achievements-sync.spec.ts`.
Kiểm tay khi có DB: đăng nhập, chơi xong một ván, mở `/profile/<id>` thấy huy hiệu đầu tiên; đăng xuất, đăng nhập lại, mở Cài đặt → Thành tích vẫn thấy huy hiệu đó.

## Rủi ro

- `GameEngine.tsx` đang được nhiều phiếu khác sửa (2ca5a8f4, 3fe41df7, 5f96e98d, 23cf4d72), nên giữ diff ở vài dòng và rebase trước khi mở PR.
- Server vẫn dựa trên kết quả ván do client gửi vào `/api/sessions`; route đó chỉ kiểm độ hợp lý. Phiếu này chặn khai khống ở API thành tích, không làm chống gian lận cho ván chơi.
- goalStreak chỉ bị chặn trần. Ngày trong DB tính theo UTC còn mục tiêu tính theo giờ máy, nên goal_3/goal_7 đôi khi được cấp trễ. Huy hiệu mục tiêu mở cục bộ mà server chưa nhận sẽ mất ở lần nạp lại.
- Huy hiệu khách đạt trước khi đăng nhập bị thay bằng danh sách server, giống cách records và history đang được nạp.
- Mỗi lần check chạy vài truy vấn findFirst có sắp xếp trên các ván của một người; đã có index theo userId nên chấp nhận được, không thêm migration.
- Lần đăng nhập đầu sau khi phát hành, người cũ được cấp bù nhiều huy hiệu cùng lúc với `unlockedAt` là thời điểm cấp bù.
