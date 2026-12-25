# Gõ ở Bản đồ phiêu lưu không được tính vào mục tiêu luyện tập hằng ngày

## File thay đổi

- `docs/plans/20261225-ban-do-tinh-muc-tieu-ngay.md`
- `docs/plans/20261211-muc-tieu-luyen-tap-hang-ngay-p.md`
- `typing-adventure/apps/web/src/lib/adventure-press.ts`
- `typing-adventure/apps/web/src/lib/__tests__/adventure-press.test.ts`
- `typing-adventure/apps/web/src/components/adventure/AdventurePlay.tsx`
- `typing-adventure/apps/web/e2e/adventure-daily-goal.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Mỗi phím gõ (đúng hoặc sai) khi đang chơi một màn trên bản đồ được cộng thời gian theo luật addTypingTime: phím đầu cộng 0, khoảng cách từ 10 000 ms trở xuống được cộng đủ, trên 10 000 ms cộng 0. | Vitest adventure-press.test.ts: dùng createCampaignState với random cố định, gọi pressAdventureKey ở các mốc cách nhau 5 000, 10 000 và 10 001 ms, có cả phím sai; kiểm progress.activeMs của useDailyGoalStore sau từng phím. |
| AC-02 | Phím làm mục tiêu đạt trên bản đồ trả goalReached = true đúng một lần, ghi lastGoalDate là hôm nay và tăng goalStreak; phím sau đó trả false. | Vitest adventure-press.test.ts: đặt activeMs sát mục tiêu 5 phút rồi bấm tiếp hai phím; kiểm goalReached, lastGoalDate, goalStreak. |
| AC-03 | Phím gõ sau khi màn đã kết thúc không được cộng: hàm trả null và progress không đổi. Phím kết thúc màn vẫn được cộng và trả result có sao. | Vitest adventure-press.test.ts: gõ hết text của một màn, kiểm result khác null, rồi gọi thêm một phím và so sánh progress trước và sau. |
| AC-04 | Đạt mục tiêu khi đang ở bản đồ và bật khoá thì khi về trang chính, menu hiện lại Đua tốc độ và Thử thách, trang /games hiện thẻ trò chơi thay cho thông báo khoá. | Playwright adventure-daily-goal.spec.ts: seed ageGroup big, postureSeen true, lockGamesUntilGoal true, dailyGoalMinutes 5 và activeMs còn thiếu khoảng 1 giây; kiểm /games đang khoá, vào /adventure chơi màn đầu, gõ có độ trễ để qua mục tiêu, bấm quay lại về trang chính, kiểm menu và /games. |
| AC-05 | Mini game, chế độ Little và phòng đua vẫn không được tính vào mục tiêu ngày. | QC dùng tìm kiếm trong apps/web/src: ngoài test và chính store, recordKeystroke chỉ được gọi ở useGameEngine.ts và adventure-press.ts; pressAdventureKey chỉ được AdventurePlay.tsx dùng. |
| AC-06 | Cách chơi bản đồ không đổi: phím đúng thì tiến, gõ xong hiện sao, WPM và độ chính xác, sao được lưu, nút chơi lại tạo ván mới gõ được. | Playwright trong cùng spec: gõ xong màn đầu, kiểm .adv-result và sao lưu ở localStorage typingAdventure_campaign, bấm chơi lại rồi gõ một phím đúng và thấy .char--correct. Chạy lại adventure-ui.test.tsx. |

## Vấn đề

Việc cộng thời gian gõ nằm trong `useGameEngine`, nên chỉ màn gõ chính được tính. `AdventurePlay` tự xử lý phím bằng `processKeypress` và không gọi `recordKeystroke`. Bé luyện 10 phút trên bản đồ thì vòng mục tiêu vẫn đứng yên, và nếu phụ huynh bật khoá thì Đua tốc độ, Thử thách và mini game vẫn bị khoá. Plan mục tiêu hằng ngày ghi chỉ tính bốn chế độ của màn chính và loại rõ mini game, Little, multiplayer, nhưng không nhắc tới bản đồ phiêu lưu. Cần chủ dự án xác nhận có tính bản đồ hay không trước khi làm.

## Cách làm

Quyết định phạm vi: tính Bản đồ phiêu lưu vào mục tiêu ngày. Bản đồ là bài luyện gõ bằng cùng luật `processKeypress` như màn chính, và không nằm trong danh sách loại trừ của plan mục tiêu ngày (mini game, Little, multiplayer).

1. Viết `docs/plans/20261225-ban-do-tinh-muc-tieu-ngay.md` theo `_template.md`, trạng thái approved. Ghi rõ quyết định trên do PTL đưa ra và chủ dự án có thể xem lại ở PR. Thêm một dòng vào Lịch sử của `docs/plans/20261211-muc-tieu-luyen-tap-hang-ngay-p.md`: phạm vi mở rộng thêm bản đồ phiêu lưu, trỏ sang plan mới.

2. Tạo `apps/web/src/lib/adventure-press.ts`, không có React, export `pressAdventureKey(state: GameState, char: string, now: number, today: string, goalMinutes: number)`:
   - `state.isFinished` thì trả `null`, không gọi store.
   - Đặt `startTime = now` nếu đang null, gọi `useDailyGoalStore.getState().recordKeystroke(now, today, goalMinutes)` đúng một lần, rồi gọi `processKeypress`.
   - Khi ván xong thì tính `calculateResult(next, elapsed)` như code hiện tại.
   - Trả `{ next, isCorrect, goalReached, result }`, trong đó `result` là `GameResult | null`.
   Phím sai cũng được cộng và phím kết thúc màn cũng được cộng, giống màn chính. Không chép lại luật 10 giây: luật đó nằm trong `addTypingTime`.

3. `AdventurePlay.tsx`: `press` gọi hàm trên với `Date.now()`, `localToday()` và `useSettingsStore.getState().dailyGoalMinutes` đọc lúc bấm. Trả `null` thì thoát. Giữ nguyên cập nhật `stateRef`, `gameState`, flash, `setResult`, `onFinish`. Nếu `goalReached` thì `play('fanfare')` từ `useSound` (hook đã tự tôn trọng nút tắt tiếng), thêm `play` vào deps. Không đăng ký component vào `useDailyGoalStore` để tránh render thừa. Không gọi `dismissCelebration`: khi về trang chính, GameEngine sẵn có sẽ hiện ăn mừng rồi tắt sau 4 giây.

4. Không sửa `useGameEngine.ts`, `daily-goal.ts`, `daily-goal-store.ts`, `AdventureHub.tsx`. Không thêm vòng tiến độ lên bản đồ, không thêm key i18n.

Thứ tự commit: `test:` (kèm plan) trước, sau đó `feat:` không sửa

## Cách kiểm thử

Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run adventure-press adventure-ui daily-goal`
- `pnpm test && pnpm typecheck && pnpm lint` (0 error)
- `pnpm --filter @typing-adventure/web test:e2e adventure-daily-goal.spec.ts`

Vitest chạy môi trường node, không có jsdom: stub `localStorage` và nạp module bằng `vi.resetModules()` + `await import()` như `daily-goal-store.test.ts`; test hàm thuần, không render AdventurePlay. Test không được phụ thuộc giờ thật: truyền `now` và `today` cố định.

E2E: dùng `seedSettings`, `typeText`, `textToType` trong `e2e/helpers/kr.ts`. Seed `typingAdventure_dailyGoal` dạng `{ state: { progress }, version: 0 }`, chỉ một lần mỗi phiên (cờ sessionStorage) để lần tải trang sau không ghi đè tiến độ. `date` tính trong trình duyệt bằng `toLocaleDateString('en-CA')`.

Thử tay với `pnpm dev`: gõ vài giây trên `/adventure`, về trang chính thấy vòng mục tiêu tăng; nghỉ quá 10 giây thì khoảng nghỉ không được cộng.

## Rủi ro

- Phiếu ghi cần chủ dự án xác nhận việc tính bản đồ. PTL đã chọn có tính; nêu rõ điều này trong mô tả PR để chủ dự án xem lại. Muốn bỏ thì chỉ cần gỡ lời gọi recordKeystroke.
- `lastKeyAt` dùng chung giữa màn chính và bản đồ: chuyển màn trong vòng 10 giây thì khoảng chuyển được cộng. Đây là cùng luật với việc bắt đầu ván mới ở màn chính, chấp nhận.
- Huy hiệu goal_3 và goal_7 vẫn chỉ được xét khi xong một ván ở màn chính, vì bản đồ không ghi kỷ lục hay huy hiệu. Ngoài phạm vi phiếu này.
- Trên bản đồ chỉ có tiếng fanfare khi đạt mục tiêu; bé tắt tiếng sẽ thấy ăn mừng khi về trang chính.
- Phiếu 4193c2de đổi gameMode của ván bản đồ trong campaign.ts. Hàm mới và test không được dựa vào gameMode. Không trùng file với phiếu đang chạy nào.
