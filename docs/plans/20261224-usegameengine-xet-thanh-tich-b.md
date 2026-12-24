# useGameEngine xét thành tích bằng kỷ lục cũ, huy hiệu mở trễ một ván

## File thay đổi

- `docs/plans/20261224-huy-hieu-mo-tre-mot-van.md`
- `typing-adventure/apps/web/src/lib/record-finished-game.ts`
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/records-store.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Store trống, ghi 1 ván hoàn thành: totalGames = 1, history có 1 mục và unlockedAchievements chứa first_game ngay sau ván đó. | Vitest record-finished-game.test.ts: gọi recordFinishedGame một lần với store mới nạp, kiểm state của useRecordsStore. |
| AC-02 | Ván đầu có accuracy 100 mở perfect ngay sau ván đó; ván có accuracy 99 thì không mở perfect. | Vitest record-finished-game.test.ts: hai case accuracy 100 và 99, mỗi case dùng store mới. |
| AC-03 | Hai ván liên tiếp đều đạt điều kiện thì first_game và perfect mỗi huy hiệu chỉ xuất hiện một lần; lần gọi thứ hai không trả lại hai id này. | Vitest record-finished-game.test.ts: gọi recordFinishedGame hai lần với accuracy 100, đếm từng id trong unlockedAchievements và kiểm giá trị trả về lần hai. |
| AC-04 | unlockAchievements không thêm id đã có hoặc id lặp trong cùng một lần gọi, và giữ thứ tự mở. | Vitest records-store.test.ts: gọi unlockAchievements(['first_game']) rồi unlockAchievements(['first_game','perfect','perfect']), mong đợi ['first_game','perfect']. |
| AC-05 | Huy hiệu mục tiêu ngày vẫn được xét: goalStreak = 3 trong daily-goal-store thì goal_3 mở khi ván kết thúc. | Vitest record-finished-game.test.ts: đặt progress.goalStreak = 3 bằng useDailyGoalStore.setState (giữ các trường khác), gọi recordFinishedGame, kiểm goal_3. |
| AC-06 | useGameEngine ghi kết quả qua recordFinishedGame khi ván kết thúc và không còn truyền snapshot recordsStore vào checkAchievements; hàm này đọc useRecordsStore.getState() sau addHistory và updateRecords. | Đọc diff useGameEngine.ts và record-finished-game.ts; chạy pnpm typecheck và pnpm lint, không có lỗi. |
| AC-07 | Test mới đỏ trước khi sửa và xanh sau khi sửa. | Kiểm lịch sử git: commit test: đứng trước commit fix:. Tại commit test: hai file test mới thất bại, tại HEAD pnpm test xanh toàn bộ. |

## Vấn đề

Effect kết thúc ván gọi `recordsStore.addHistory` và `updateRecords`, rồi truyền `recordsStore.records` và `recordsStore.history` vào `checkAchievements`. `recordsStore` là snapshot của lần render hiện tại, nên hai giá trị này chưa gồm ván vừa xong. Ví dụ ván đầu tiên vẫn thấy `totalGames = 0`, huy hiệu `first_game` chỉ mở sau ván thứ hai; ván đạt 100% chính xác cũng phải chơi thêm một ván mới được tính.

## Cách làm

Lỗi có thật: trong effect kết thúc ván ở useGameEngine.ts, `recordsStore` là snapshot lúc render, nên checkAchievements nhận records/history chưa có ván vừa xong.

apps/web chạy Vitest với environment `node`, không có jsdom hay testing-library. Vì vậy tách phần ghi kết quả ra một hàm không phụ thuộc React để test được, không thêm dependency.

Các bước:
0. Làm sau phiếu fa720e88 (cùng sửa useGameEngine.ts). Đọc lại bản mới nhất của hook, chỉ sửa effect "Save result when game finishes" và phần liên quan recordsStore, giữ nguyên thay đổi timer/live stats của phiếu kia.
1. Viết docs/plans/20261224-huy-hieu-mo-tre-mot-van.md theo docs/plans/_template.md, trạng thái `approved`, liệt kê đủ file bên dưới.
2. Commit `test:` trước: tạo hai file test, chạy và xác nhận đỏ.
   - lib/__tests__/record-finished-game.test.ts: dùng store thật, `vi.resetModules()` + `await import()` trong beforeEach (mẫu: stores/__tests__/game-store-error-mode.test.ts). Có thể stub localStorage nếu persist in cảnh báo. Nạp store và hàm sau cùng một lần resetModules để chúng dùng chung instance.
   - stores/__tests__/records-store.test.ts: test chống trùng của unlockAchievements.
3. Commit `fix:`, không sửa file test:
   - Tạo apps/web/src/lib/record-finished-game.ts, export `recordFinishedGame(level: Level, result: GameResult): string[]`. Thứ tự: `useRecordsStore.getState().addHistory({...})` với đúng các trường hiện có, rồi `updateRecords(...)`, rồi gọi lại `useRecordsStore.getState()` để lấy records, history, unlockedAchievements mới. Truyền chúng vào `checkAchievements` kèm `goalStreak` từ `useDailyGoalStore.getState().progress.goalStreak`. Nếu có id mới thì gọi `unlockAchievements`. Trả về danh sách id mới mở.
   - useGameEngine.ts: effect còn `playComplete()` và `recordFinishedGame(gameState.level, result)`, giữ điều kiện `result && showCelebration` và deps hiện tại. Bỏ `const recordsStore = useRecordsStore()` cùng các import không còn dùng (useRecordsStore, checkAchievements). Giữ useDailyGoalSt

## Cách kiểm thử

Trong typing-adventure/:
1. pnpm --filter @typing-adventure/web exec vitest run record-finished-game records-store
2. pnpm test, pnpm typecheck, pnpm lint (nếu typecheck báo thiếu Prisma client thì chạy pnpm --filter @typing-adventure/db db:generate trước).
3. Kiểm tay nếu chạy được app: xoá khoá localStorage typingAdventure_records, tải lại trang, chơi xong 1 ván; unlockedAchievements trong khoá đó phải có first_game ngay, và có thêm perfect nếu ván đạt 100%.

## Rủi ro

- Trùng file useGameEngine.ts với phiếu fa720e88: làm sau phiếu đó và chỉ sửa effect lưu kết quả để tránh xung đột.
- Effect phải chạy đúng một lần mỗi ván: không thêm deps mới, nếu không totalGames và history sẽ bị đếm lặp.
- Bỏ đăng ký useRecordsStore trong hook làm hook không render lại khi kỷ lục đổi; hook không trả dữ liệu kỷ lục ra ngoài nên không ảnh hưởng nơi gọi.
- Test chỉ phủ hàm tách ra, không render hook vì project chưa có môi trường DOM; phần nối dây trong hook kiểm bằng đọc diff và kiểm tay.
- Danh sách huy hiệu đã bị trùng sẵn trong localStorage chỉ được dọn ở lần mở huy hiệu kế tiếp.
