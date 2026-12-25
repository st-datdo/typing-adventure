# Bài thi gõ: đồng hồ đếm ngược không render lại cả đoạn văn 5 lần mỗi giây

## File thay đổi

- `docs/plans/20261225-dong-ho-bai-thi-go.md`
- `typing-adventure/apps/web/src/lib/countdown-timer.ts`
- `typing-adventure/apps/web/src/lib/__tests__/countdown-timer.test.ts`
- `typing-adventure/apps/web/src/components/typing-test/TypingTestClock.tsx`
- `typing-adventure/apps/web/src/components/typing-test/TypingTest.tsx`
- `typing-adventure/apps/web/src/components/typing-test/__tests__/TypingTestClock.test.tsx`
- `typing-adventure/apps/web/e2e/typing-test-clock.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | AC-01: Khi đang thi mà không gõ phím trong 3 giây, WordDisplay không render lại lần nào dù đồng hồ vẫn đếm. | e2e/typing-test-clock.spec.ts: gõ một phím, tiến giờ giả 15 bước 200ms, đếm số lần object __reactProps$ của .word-display đổi tham chiếu: bằng 0, trong khi chữ ở .typing-test__timer đã giảm. Đối chứng: gõ thêm một phím thì tham chiếu đổi. |
| AC-02 | AC-02: TypingTest không còn giữ thời gian còn lại hay interval; đồng hồ nằm trong component con TypingTestClock. | TypingTestClock.test.tsx đọc mã nguồn TypingTest.tsx: có <TypingTestClock, không có setInterval và setRemaining. |
| AC-03 | AC-03: Đồng hồ chỉ báo cập nhật khi số giây hiển thị (làm tròn lên) thay đổi. | countdown-timer.test.ts với fake timers, 60 giây: ngay khi bắt đầu onSecond được gọi 1 lần với 60; đến 900ms vẫn 1 lần; sau 3000ms các giá trị đã báo đúng là 60, 59, 58, 57. |
| AC-04 | AC-04: Hết giờ thì bài thi kết thúc không sớm, trễ không quá 200ms, và chỉ gọi finish một lần. | countdown-timer.test.ts: tại 59 900ms onTimeUp chưa được gọi; tại 60 200ms đã gọi đúng 1 lần; thêm 5 giây vẫn 1 lần và vi.getTimerCount() bằng 0. Đọc TypingTestClock.tsx xác nhận onTimeUp gọi finish của store. |
| AC-05 | AC-05: Dừng đồng hồ giữa chừng (gõ xong bài sớm hoặc rời trang) thì không còn timer và không gọi kết thúc nữa. | countdown-timer.test.ts: gọi hàm dọn dẹp ở giây thứ 10, vi.getTimerCount() bằng 0; tiến thêm 60 giây, onTimeUp được gọi 0 lần. |
| AC-06 | AC-06: Bấm thi lại sau khi hết giờ thì màn thi hiện lời nhắc gõ để bắt đầu, và sau phím đầu tiên đồng hồ hiện đủ 60 giây. | e2e/typing-test-clock.spec.ts: tiến giờ giả quá 60 giây để ra màn kết quả, bấm nút thi lại, kiểm chữ ttPressToStart, gõ một phím khi đồng hồ giả đang dừng, .typing-test__timer hiện 60. |
| AC-07 | AC-07: Khi chưa gõ phím, đồng hồ giữ markup cũ: lớp typing-test__timer, aria-live polite và chữ ttPressToStart; toàn bộ kiểm tra tự động vẫn đạt. | TypingTestClock.test.tsx dùng renderToStaticMarkup với startTime null để kiểm lớp, aria-live và chữ; chạy pnpm typecheck, pnpm lint, pnpm test đều đạt. |

## Vấn đề

TypingTest giữ remaining trong state của component cha và cập nhật mỗi 200ms bằng số lẻ, nên lần nào cũng render lại. WordDisplay không được memo, vì vậy mỗi nhịp lại tách chuỗi, gom nhóm từ và tạo lại phần tử cho từng ký tự của bài. Màn hình chỉ hiện số giây đã làm tròn, nên khoảng 4 trong 5 lần render không đổi gì. Phiếu timeAttack đã merge chỉ xử lý màn chơi chính, không gồm màn này.

## Cách làm

Nguyên nhân gốc: `remaining` nằm trong state của TypingTest nên mỗi nhịp 200ms render lại cả cây. Cách sửa là đưa đồng hồ xuống một component lá. Không cần React.memo cho WordDisplay (khi gõ thì gameState đổi thật) và KHÔNG sửa WordDisplay.tsx, typing-test-store.ts, time-attack-timer.ts.

0. Viết `docs/plans/20261225-dong-ho-bai-thi-go.md` theo `docs/plans/_template.md`, đánh dấu `approved`. Commit `test:` trước, commit code sau và không sửa file test trong commit code. Không thêm comment, không thêm dependency (không cài jsdom hay testing-library).

1. Tạo `apps/web/src/lib/countdown-timer.ts`, export `startCountdown({ startTime, seconds, onSecond, onTimeUp }): () => void`.
 - Hàm `tick` tính `left = Math.max(0, seconds - (Date.now() - startTime) / 1000)` và `shown = Math.ceil(left)`.
 - Chỉ gọi `onSecond(shown)` khi `shown` khác giá trị đã báo lần trước. Báo ngay một lần khi bắt đầu để giá trị cũ luôn được đặt lại.
 - Interval 100ms. Khi `left <= 0`: `clearInterval` trước, rồi gọi `onTimeUp` đúng một lần.
 - Trả về hàm dọn dẹp xoá interval.
 - Dùng interval so với Date.now(), không dùng một setTimeout dài, để bài thi kết thúc ngay khi máy thức dậy.

2. Tạo `apps/web/src/components/typing-test/TypingTestClock.tsx` ('use client'), props `{ startTime: number | null }`.
 - State cục bộ `secondsLeft`, khởi tạo bằng TYPING_TEST_SECONDS; lang lấy từ settings store.
 - Effect phụ thuộc `[startTime]`: null thì không tạo timer; ngược lại `return startCountdown({ startTime, seconds: TYPING_TEST_SECONDS, onSecond: setSecondsLeft, onTimeUp: () => useTypingTestStore.getState().finish(Date.now()) })`.
 - Giữ nguyên markup `<div className="typing-test__timer" aria-live="polite">` và hai chuỗi i18n `ttPressToStart`, `ttTimeLeft`.

3. `TypingTest.tsx`: xoá state `remaining`, effect setInterval và `setRemaining` trong `begin`; thay khối timer bằng `<TypingTestClock startTime={gameState.startTime} />`. Clock chỉ có mặt ở màn đang thi, nên khi có kết quả nó unmount và dọn interval; bấ

## Cách kiểm thử

Trong `typing-adventure/`:
1. Nếu chưa cài: `pnpm install`, rồi `pnpm --filter @typing-adventure/db db:generate`.
2. `pnpm --filter @typing-adventure/web exec vitest run countdown-timer TypingTestClock typing-test-store`
3. `pnpm typecheck && pnpm lint && pnpm test`
4. `pnpm --filter @typing-adventure/web test:e2e typing-test-clock` (cần trình duyệt Playwright và môi trường theo playwright.config.ts).
5. Kiểm tay: `pnpm dev`, mở /typing-test, bắt đầu, gõ một phím rồi dừng. Trong React DevTools Profiler chỉ TypingTestClock render, khoảng 1 lần mỗi giây. Chờ hết giờ: màn kết quả hiện một lần. Bấm thi lại và gõ: đồng hồ bắt đầu từ 60.

## Rủi ro

- Phép đếm render trong e2e dựa vào thuộc tính nội bộ `__reactProps$` của React, có thể đổi khi nâng React; đối chứng dương trong AC-01 giúp phát hiện nếu cách đo hỏng.
- Vitest của web không có DOM, nên nếu môi trường không chạy được Playwright thì AC-01 và AC-06 chỉ kiểm được gián tiếp qua nối dây và Profiler.
- Đồng hồ giả của Playwright vẫn tự chạy sau `install()`; phải `pauseAt` để tránh test chập chờn.
- Tab chạy nền bị trình duyệt giãn interval nên có thể kết thúc trễ hơn 200ms, giống hiện tại.
- Mỗi phím gõ vẫn render lại WordDisplay vì gameState đổi; tối ưu phần đó nằm ngoài phiếu.
