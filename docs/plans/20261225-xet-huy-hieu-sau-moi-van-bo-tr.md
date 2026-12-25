# Xét huy hiệu sau mỗi ván: bỏ truy vấn lịch sử cho huy hiệu đã mở và chỉ lấy cột cần dùng

## File thay đổi

- `docs/plans/20261225-xet-huy-hieu-bot-truy-van.md`
- `typing-adventure/apps/web/src/lib/achievement-evidence.ts`
- `typing-adventure/apps/web/src/app/api/achievements/check/route.ts`
- `typing-adventure/apps/web/src/app/api/achievements/__tests__/achievements-check.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi perfect, combo_50, cps_5 và three_star_all đều đã mở, một lần POST /api/achievements/check không truy vấn bảng GameSession, và vẫn trả đúng huy hiệu mới dựa trên records (ví dụ first_game). | Unit test trong achievements-check.test.ts: thêm sẵn 4 huy hiệu vào db.achievements và record totalGames 1; mong đợi findFirst được gọi 0 lần và newUnlocks là ['first_game']. |
| AC-02 | Khi chưa mở huy hiệu nào, một lần check gọi đúng 6 truy vấn GameSession: accuracy, maxCombo, cps và stars cho từng cấp easy, medium, hard. | Unit test: không có huy hiệu đã mở; mong đợi findFirst được gọi 6 lần, so orderBy và where.level của từng lần gọi. |
| AC-03 | Khi chỉ còn một trong 4 huy hiệu chưa mở, chỉ chạy truy vấn phục vụ huy hiệu đó: perfect, combo_50, cps_5 mỗi cái 1 truy vấn, three_star_all 3 truy vấn. Huy hiệu đó vẫn mở được khi có ván đủ điều kiện. | Unit test it.each cho 4 huy hiệu: mở sẵn 3 huy hiệu còn lại, thêm ván đủ điều kiện; kiểm số lần gọi, orderBy và newUnlocks. |
| AC-04 | Mọi truy vấn GameSession của lần check đều có select và select không chứa mistakeMap, textContent. | Unit test đọc args của mọi lần gọi findFirst khi chưa mở huy hiệu nào: select có mặt, không có hai khoá mistakeMap và textContent, có đủ 10 cột cần map. |
| AC-05 | Mọi huy hiệu trong ACHIEVEMENTS có hàm check đọc lịch sử ván đều có truy vấn tương ứng, để huy hiệu thêm sau này không bị bỏ sót. | Unit test: tập id của ACHIEVEMENTS có check.length >= 2 bằng tập khoá của SESSION_EVIDENCE_QUERIES. |
| AC-06 | Kết quả newUnlocks không đổi với cùng dữ liệu, gồm cả lần gọi thứ hai trả mảng rỗng. | Các test sẵn có trong achievements-check.test.ts và achievements.int.test.ts đạt mà không sửa phần mong đợi của chúng. |

## Vấn đề

Sau mỗi ván lưu thành công, client gọi /api/achievements/check. loadAchievementEvidence luôn chạy 6 truy vấn, trong đó 5 truy vấn tìm ván có accuracy, maxCombo, cps và stars cao nhất của bé. Schema không có index theo các cột sắp xếp này, nên chi phí tăng theo số ván đã chơi. Mỗi truy vấn còn lấy cả dòng, gồm mistakeMap và textContent. Năm truy vấn này chỉ phục vụ 4 huy hiệu perfect, combo_50, cps_5 và three_star_all, nhưng vẫn chạy khi cả 4 đã mở.

## Cách làm

1. Viết `docs/plans/20261225-xet-huy-hieu-bot-truy-van.md` theo `_template.md`, trạng thái `approved`.

2. Commit `test:` trước: mở rộng `achievements-check.test.ts`.
- Đổi `gameSession.findFirst` trong mock thành `vi.fn` để đếm số lần gọi và đọc args. Xoá mock trong `beforeEach`. Mock cần chấp nhận `select`. Giữ nguyên các test hiện có.
- Thêm các test nêu ở phần tiêu chí.

3. Sửa `achievement-evidence.ts`.
- Khai báo hằng `SESSION_SELECT` (dùng `satisfies Prisma.GameSessionSelect` nếu package db export `Prisma`, nếu không thì `as const`), chỉ gồm các cột đang được map: createdAt, level, wpm, cps, accuracy, timeSeconds, wordCount, score, stars, maxCombo.
- Export bảng `SESSION_EVIDENCE_QUERIES`, khoá là id huy hiệu, giá trị là hàm nhận `userId` và trả mảng truy vấn `findFirst`:
  - `perfect`: accuracy desc
  - `combo_50`: maxCombo desc
  - `cps_5`: cps desc
  - `three_star_all`: 3 truy vấn stars desc theo easy/medium/hard
- `loadAchievementEvidence(userId, claimedGoalStreak, unlockedIds: string[])` chỉ gọi hàm của những id chưa có trong `unlockedIds`, chạy bằng `Promise.all` cùng `userRecord.findUnique`. Phải lọc trước khi gọi hàm, vì `findFirst` không được gọi cho huy hiệu đã mở. Phần map ra `records` và `history` giữ nguyên.

4. Sửa `check/route.ts`: trong try/catch hiện có, lấy `unlocked` trước, đổi thành mảng id, truyền vào `loadAchievementEvidence`, rồi dùng lại mảng đó cho `checkAchievements`. Response, rate limit và `createMany` không đổi.

Không chép ngưỡng (100, 50, 5, 3 sao) sang web: luật vẫn chỉ nằm trong `checkAchievements` của game-engine. Không sửa game-engine, client, `schema.prisma`, không thêm index hay migration. Không thêm comment vào code.

## Cách kiểm thử

Chạy trong typing-adventure/:
1. `pnpm --filter @typing-adventure/web exec vitest run achievements-check`: mọi test cũ và mới đạt.
2. `pnpm typecheck`, `pnpm lint` và `pnpm test`: không có lỗi.
3. Khi có DB local đã migrate: `pnpm --filter @typing-adventure/web test:integration`: achievements.int.test.ts đạt, xác nhận select hợp lệ với Prisma và Postgres thật.
4. Đọc diff: schema.prisma, game-engine và achievement-sync.ts không đổi.

## Rủi ro

- Route đọc huy hiệu đã mở trước rồi mới lấy bằng chứng, nên thêm một lượt chờ DB nối tiếp. Truy vấn này có index theo userId và ít dòng nên chi phí nhỏ.
- Bé chưa mở đủ 4 huy hiệu vẫn phải chạy truy vấn sắp xếp không có index riêng. Phiếu này không thêm index để tránh migration và tránh tăng chi phí ghi ván; chỉ xem lại nếu có số đo cho thấy cần.
- Huy hiệu mới dựa trên lịch sử mà quên khai báo truy vấn sẽ không bao giờ mở; test đối chiếu với ACHIEVEMENTS chặn việc này. Test dựa vào check.length nên hàm check mới phải khai báo tham số lịch sử tường minh, không dùng giá trị mặc định hay rest.
- Hai lần check chạy song song có thể cùng thấy huy hiệu chưa mở, giống hiện nay; skipDuplicates và ràng buộc unique vẫn ngăn ghi trùng.
