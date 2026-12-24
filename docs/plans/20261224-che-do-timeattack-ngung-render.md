# Chế độ timeAttack: ngừng render lại cả màn chơi 10 lần mỗi giây

Trạng thái: approved

## File thay đổi

- `docs/plans/20261224-che-do-timeattack-ngung-render.md`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/live-stats.test.ts`
- `typing-adventure/apps/web/src/lib/time-attack-timer.ts`
- `typing-adventure/apps/web/src/lib/__tests__/time-attack-timer.test.ts`
- `typing-adventure/apps/web/src/stores/game-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-time-attack.test.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/StatsBar.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi chơi timeAttack mà không gõ phím trong 2 giây, game store không phát thông báo nào và `gameState` giữ nguyên tham chiếu, nên WordDisplay và Keyboard không bị render lại theo nhịp đồng hồ. | game-store-time-attack.test.ts dùng vi.useFakeTimers: startGame('timeAttack'), setStartTime(Date.now()), chạy startTimeAttackTimer với finishGame của store, đăng ký useGameStore.subscribe(spy), advanceTimersByTime(2000); spy được gọi 0 lần và gameState là cùng object. Đọc useGameEngine.ts xác nhận effect Timer dùng đúng helper này và không ghi store ở mỗi nhịp. |
| AC-02 | Interval hết giờ chỉ được tạo khi mode là timeAttack, đã có startTime và ván chưa kết thúc. | time-attack-timer.test.ts: với classic, lesson, challenge, với startTime null và với isFinished true, vi.getTimerCount() bằng 0; với timeAttack đang chơi thì bằng 1, và về 0 sau khi gọi hàm dọn dẹp. |
| AC-03 | Ván timeAttack kết thúc đúng một lần khi hết giờ, trễ không quá 200 ms và không kết thúc sớm. | time-attack-timer.test.ts với thời lượng 60 giây: tại 59 900 ms onTimeUp chưa được gọi; tại 60 200 ms đã gọi đúng 1 lần; chạy thêm 5 giây vẫn là 1 lần và không còn timer. |
| AC-04 | Gọi finishGame khi ván đã kết thúc không tạo kết quả mới và không mở lại màn chúc mừng. | game-store-time-attack.test.ts: gọi finishGame, lưu result, gọi dismissCelebration, gọi finishGame lần nữa; result là cùng object và showCelebration vẫn false. |
| AC-05 | Đồng hồ trên StatsBar đếm ngược từ thời lượng đã chọn về 0:00 ở timeAttack, không xuống âm, và đếm lên ở mode khác. | live-stats.test.ts: getClockSeconds với thời lượng 60 trả 60, 45, 0, 0 khi elapsed là 0, 15, 60, 61; ở classic trả đúng elapsed. Đọc StatsBar.tsx xác nhận interval cục bộ hiển thị formatTime(getClockSeconds(...)). |
| AC-06 | Công thức CPS/WPM/độ chính xác trực tiếp của màn chơi chính chỉ còn ở calculateLiveStats, được StatsBar và calculateResult dùng chung, và cho cùng kết quả như trước. | live-stats.test.ts: 50 phím đúng trên 60 phím trong 30 giây cho wpm 20, cps xấp xỉ 1.667, accuracy 83; elapsed 0 cho cps và wpm 0; chưa gõ phím nào cho accuracy 100; calculateResult khớp các số này (cps 1.67). Đọc StatsBar.tsx không còn phép tính riêng. |
| AC-07 | updateTimeRemaining, getDisplayTime và getLiveStats không còn trong mã nguồn, và toàn bộ kiểm tra tự động vẫn đạt. | Tìm ba tên này trong typing-adventure/apps và typing-adventure/packages (bỏ node_modules, .next) không có kết quả; pnpm typecheck, pnpm lint và pnpm test đều đạt. |

## Vấn đề

useGameEngine gọi updateTimeRemaining mỗi 100 ms, tạo object gameState mới. GameEngine đăng ký toàn bộ game store nên cả cây render lại 10 lần/giây dù không gõ: WordDisplay tách lại toàn văn bản (timeAttack dài gấp 3), Keyboard và HandGuide dựng lại; các component này không dùng memo. StatsBar đã tự tính đồng hồ từ startTime bằng interval riêng, không đọc timeRemaining. Ở các mode khác interval vẫn chạy nhưng không làm gì. Hook còn trả getDisplayTime/getLiveStats lặp công thức của StatsBar mà GameEngine không dùng.

## Cách làm

Nguyên nhân gốc là `updateTimeRemaining` ghi store mỗi 100 ms. Bỏ lần ghi này là cây GameEngine hết render lại khi không gõ; không cần thêm React.memo (khi gõ thì gameState đổi thật nên memo không giúp gì).

0. Viết `docs/plans/20261224-che-do-timeattack-ngung-render.md` theo `docs/plans/_template.md`, đánh dấu `approved`. Commit `test:` trước, commit code sau; commit code không sửa file test. Không thêm comment vào code, không thêm dependency.

1. `packages/game-engine/src/engine.ts`: thêm 2 hàm thuần và export qua `index.ts`:
 - `calculateLiveStats(state, elapsedSeconds)` trả `{ cps, wpm, accuracy }`: chuyển nguyên công thức đang nằm trong `calculateResult` (cps chưa làm tròn; elapsed <= 0 thì cps và wpm = 0; chưa gõ phím nào thì accuracy = 100). `calculateResult` gọi hàm này, giữ nguyên `Number(cps.toFixed(2))` và mọi kết quả cũ.
 - `getClockSeconds(state, elapsedSeconds)`: timeAttack trả `Math.max(0, timeAttackDuration - elapsedSeconds)`, mode khác trả `elapsedSeconds`.

2. Tạo `apps/web/src/lib/time-attack-timer.ts`, export `startTimeAttackTimer(state, onTimeUp)` trả hàm dọn dẹp. Nếu mode khác timeAttack, `startTime` null hoặc `isFinished` thì KHÔNG gọi `setInterval`, trả hàm rỗng. Ngược lại tạo interval 100 ms chỉ so `Date.now()` với `startTime` qua `getClockSeconds`; khi còn 0 thì `clearInterval` trước rồi gọi `onTimeUp` một lần. Giữ interval thay vì một `setTimeout` dài để ván kết thúc ngay khi máy thức dậy sau khi ngủ. Không ghi store ở mỗi nhịp.

3. `useGameEngine.ts`: effect Timer chỉ còn `return startTimeAttackTimer(gameState, () => useGameStore.getState().finishGame())`, giữ 4 dependency hiện có. Không đưa cả `gameState` vào dependency, nếu không timer sẽ tạo lại mỗi phím. Xoá `timerRef`, `getElapsedSeconds`, `getDisplayTime`, `getLiveStats`, import `formatTime` và các mục tương ứng trong phần return. Không động tới các phần khác của hook.

4. `game-store.ts`: xoá `updateTimeRemaining` (interface và phần cài đặt). `finishGame` thoát sớm nếu `gameState.isFinished` đã là true: không tính lại `result`, không bật lại `showCelebration`. Giữ nguyên các action khác và field `timeRemaining` trong GameState.

5. `StatsBar.tsx`: giữ interval cục bộ 100 ms và các dependency hiện có. Thay phép tính riêng bằng `calculateLiveStats(gameState, elapsed)`, hiển thị đồng hồ bằng `formatTime(getClockSeconds(gameState, elapsed))`; `cps` vẫn hiển thị qua `toFixed(2)`.

## Cách kiểm thử

Trong `typing-adventure/`:
1. Nếu chưa cài: `pnpm install`, rồi `pnpm --filter @typing-adventure/db db:generate`.
2. `pnpm --filter @typing-adventure/game-engine exec vitest run live-stats`
3. `pnpm --filter @typing-adventure/web exec vitest run time-attack`
4. `pnpm typecheck && pnpm lint && pnpm test`
5. Nếu chạy được trình duyệt: `pnpm dev`, chọn chế độ tính giờ, gõ một phím rồi dừng 2 giây. Trong React DevTools Profiler, StatsBar vẫn cập nhật (GhostMarker cũng có thể cập nhật nếu đang bật), còn WordDisplay, Keyboard và HandGuide không render lại. Chờ hết giờ: màn kết quả hiện đúng một lần. Bấm chơi lại: ván mới đếm ngược bình thường.

## Rủi ro

- Field `timeRemaining` vẫn còn trong GameState nhưng chỉ mang giá trị ban đầu; nơi nào đọc nó để hiện đồng hồ sẽ sai. DEV cần tìm các nơi đọc field này trong apps/web trước khi xoá updateTimeRemaining.
- Web không có môi trường DOM cho unit test, nên việc không render lại được chứng minh gián tiếp qua store; Profiler là bước kiểm tay.
- Chuyển công thức ra khỏi calculateResult có thể làm lệch cách làm tròn; cần giữ nguyên và để test cũ của engine bảo vệ.
- StatsBar và GhostMarker vẫn tự cập nhật mỗi 100 ms trong phạm vi nhỏ của mình; đây là chủ ý, ngoài phạm vi phiếu.
- Khi tab chạy nền, trình duyệt giãn interval nên ván có thể kết thúc trễ hơn 200 ms; hành vi này giống hiện tại.

## Lịch sử

- v1 2026-12-24 10:31: bản đầu; phần cuối mục Cách làm bị cắt ở bước 4.
- v2 2026-12-24 15:46: sau review PR, DEV viết lại phần bị cắt (cuối bước 4, bước 5) theo AC-04, AC-05, AC-06 và code ở commit b50d1b1; thêm trạng thái, sửa tên file plan. Không đổi hướng.
