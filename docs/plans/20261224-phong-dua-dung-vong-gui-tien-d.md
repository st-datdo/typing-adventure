# Phòng đua: dừng vòng gửi tiến độ 250ms khi đã về đích và bỏ lượt gửi trùng ở mỗi phím

## File thay đổi

- `docs/plans/20261224-phong-dua-dung-gui-tien-do.md`
- `typing-adventure/apps/web/src/lib/multiplayer/race-reporter.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/player-updates.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-reporter.test.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/player-updates.test.ts`
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Sau khi về đích, WPM và độ chính xác không đổi dù chờ thêm 5 giây. | race-reporter.test.ts, đồng hồ giả: chạy reporter, gọi finish(), ghi lại lần onStats cuối, tua 5000ms; onStats không được gọi thêm và vi.getTimerCount() bằng 0. |
| AC-02 | Sau khi gửi finish, client không gửi thêm progress nào, và finish chỉ được gửi một lần. | race-reporter.test.ts: gọi finish() hai lần rồi tua 5000ms; sendFinish được gọi đúng 1 lần với wpm, accuracy, thời gian đúng, số lần gọi sendProgress không tăng sau finish. |
| AC-03 | Khi đang đua, client gửi tối đa 4 progress mỗi giây dù gõ nhanh. | race-reporter.test.ts: trong 1000ms giả, tăng currentIndex mỗi 20ms; sendProgress được gọi đúng 4 lần. |
| AC-04 | Tiến độ mới nhất được gửi đi trong vòng 250ms kể từ lúc gõ. | race-reporter.test.ts: đổi currentIndex giữa hai nhịp, tua tới nhịp kế tiếp (không quá 250ms); sendProgress nhận đúng index mới nhất cùng wpm và accuracy tính theo công thức cũ. |
| AC-05 | Khi nhận player_finished, người đó có currentIndex bằng độ dài đoạn chữ nên thanh tiến độ đầy 100%; người chơi khác không đổi. | player-updates.test.ts: applyPlayerFinished với người đang ở index nhỏ hơn textLength; kiểm currentIndex, wpm, accuracy, finished và người còn lại. Đọc MultiplayerProvider.tsx xác nhận handler player_finished gọi hàm này. |
| AC-06 | Trang đua chỉ gửi progress và finish qua reporter, không còn effect gửi theo từng phím và không tự tạo setInterval. | race-reporter.test.ts đọc mã nguồn page.tsx: có startRaceReporter(, không có setInterval, không có lời gọi trực tiếp sendProgress( hay sendFinish(. QC đọc thêm effect cleanup có gọi stop(). |

## Vấn đề

Trong race/[roomId]/page.tsx, setInterval 250ms chỉ bị xóa khi state.status đổi, không dừng khi người chơi gõ xong. Trong lúc chờ người khác, nó vẫn gọi setLocalWpm với thời gian trôi tiếp, nên WPM trên thẻ về đích tụt dần, đồng thời vẫn gửi sự kiện progress mà server bỏ đi (updateProgress trả null khi player.finished). Khi đang đua, effect theo localIndex còn gửi thêm một progress ở mỗi phím đúng, ngoài nhịp 250ms. Mỗi progress hợp lệ được phát cho cả phòng và làm mọi máy render lại trang đua.

## Cách làm

Xác nhận lỗi trong race/[roomId]/page.tsx: interval 250ms chỉ phụ thuộc state.status, nên sau khi về đích vẫn chạy setLocalWpm và sendProgress. Effect theo [localIndex] gửi thêm một progress ở mỗi phím đúng. Chỉ sửa phía client, không đổi server hay contract event.

0. Viết docs/plans/20261224-phong-dua-dung-gui-tien-do.md theo docs/plans/_template.md, trạng thái approved, liệt kê đúng các file trong plan này. Commit test trước, code sau. Commit code không sửa file test. Không thêm comment vào code, không thêm dependency.

1. Tạo apps/web/src/lib/multiplayer/race-reporter.ts, module thuần TS, không React:
- export const PROGRESS_INTERVAL_MS = 250.
- export function startRaceReporter({ startTime, read, onStats, sendProgress, sendFinish }) trả về { finish, stop }.
- read() trả { currentIndex, correctKeys, totalKeys }. onStats(wpm, accuracy). sendProgress(currentIndex, wpm, accuracy). sendFinish(wpm, accuracy, timeSeconds).
- Có một hàm nội bộ duy nhất tính elapsed, wpm, accuracy từ read() và Date.now(), giữ nguyên công thức đang có trong page (wpm = round((correct/5)/(elapsed/60)), 0 khi elapsed <= 0; accuracy 100 khi chưa gõ phím nào). Dùng chung cho nhịp và finish.
- Mỗi 250ms: tính, gọi onStats rồi sendProgress. Vẫn gửi cả khi index không đổi, vì WPM của người dừng gõ phải giảm trên máy đối thủ.
- finish(): clearInterval TRƯỚC, tính số liệu cuối, gọi onStats và sendFinish đúng một lần, trả về elapsed (giây). Gọi lại hoặc gọi sau stop() thì không gửi gì, trả null.
- stop(): clearInterval, gọi nhiều lần vẫn an toàn.

2. Tạo apps/web/src/lib/multiplayer/player-updates.ts: export function applyPlayerFinished(players, { userId, wpm, accuracy }, textLength), trả mảng mới, người khớp userId có wpm, accuracy, finished: true và currentIndex: textLength; người khác giữ nguyên. Lý do: bỏ lượt gửi mỗi phím thì progress cuối có thể trễ tới 250ms, mà handler player_finished hiện không đặt currentIndex, nên thanh của người về đích sẽ dừng trước vạch.

3. MultiplayerProvider.tsx: 

## Cách kiểm thử

Trong typing-adventure/: pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer, rồi pnpm test, pnpm typecheck, pnpm lint (0 error). Nếu môi trường có DB và chạy được dev:ws: mở hai trình duyệt với hai tài khoản, vào cùng phòng và đua; một người gõ xong trước, chờ 5 giây, WPM trên thẻ về đích đứng yên, thanh của người đó đầy ở cả hai máy, tab Network (WS) không có thêm tin progress từ máy đã xong.

## Rủi ro

- Progress thưa hơn nên mỗi lần index nhảy nhiều ký tự hơn. Đã đối chiếu progress-check.ts: ngưỡng nhảy quá 5 ký tự chỉ xét khi khoảng cách dưới 100ms, và nhịp 250ms cho tới 12 ký tự mỗi lượt, nên gõ thật không bị đánh dấu. Mạng nghẽn dồn tin vẫn có thể gây đánh dấu nhầm như hiện nay; không sửa trong phiếu này.
- Thanh của chính người chơi trên RaceTrack lấy từ progress_update nên sẽ cập nhật theo nhịp 250ms thay vì từng phím; chấp nhận được, chữ đang gõ vẫn phản hồi ngay.
- Reporter giữ sendProgress và sendFinish từ lúc vào RACING; roomId không đổi trong cuộc đua, kể cả khi kết nối lại, nên an toàn.
- Không có test render React; phần nối dây trong page chỉ được kiểm bằng đọc mã nguồn và thử tay.
