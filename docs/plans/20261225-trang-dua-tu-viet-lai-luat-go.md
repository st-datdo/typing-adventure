# Trang đua gọi game-engine cho luật gõ phím và công thức WPM thay vì tự viết lại

## File thay đổi

- `docs/plans/20261224-trang-dua-dung-game-engine.md`
- `typing-adventure/apps/web/src/lib/multiplayer/race-session.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-session.test.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/race-reporter.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-reporter.test.ts`
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Cùng một chuỗi phím có cả đúng và sai, state sau typeRaceKey bằng state khi gọi thẳng processKeypress, và WPM, độ chính xác từ getRaceStats bằng calculateLiveStats với cùng số giây. | Unit test trong race-session.test.ts chạy song song hai đường trên cùng chuỗi phím với now cố định, so state và chỉ số; thêm ca startTime null cho WPM 0. |
| AC-02 | createRaceState giữ nguyên từng ký tự của text server gửi (kể cả chữ hoa, số, dấu) và có wordBoundaries khớp các từ trong text. | Unit test với text 'cat dog' và text có ký tự ngoài a-z: state.text không đổi, wordBoundaries bằng computeWordBoundaries(text). |
| AC-03 | Gõ sai không tiến: currentIndex giữ nguyên, combo về 0, tổng số phím tăng 1, maxCombo không giảm. | Unit test gõ vài phím đúng rồi một phím sai qua typeRaceKey và kiểm bốn giá trị. |
| AC-04 | Gõ hết đoạn cho kết quả finish đúng một lần; mọi phím sau đó bị bỏ qua, và trang chỉ gọi sendFinish khi có finish. | Unit test gõ hết text rồi gõ thêm: đếm đúng một finish khác null, các lần sau trả null. Đọc page.tsx: chỉ có một chỗ gọi sendFinish, nằm trong nhánh finish khác null. |
| AC-05 | Mỗi từ gõ xong chỉ được báo một lần để đọc: ở ký tự cuối của từ, không báo lại ở dấu cách theo sau. | Unit test gõ 'cat dog' qua typeRaceKey: danh sách completedWord khác null đúng bằng ['cat', 'dog']. |
| AC-06 | page.tsx không còn tự so ký tự, đếm phím, tính combo, dò từ hay công thức WPM/độ chính xác; WordDisplay và Keyboard nhận state do createRaceState/typeRaceKey trả về. | Đọc page.tsx: không còn phép chia 5 hoặc chia 60 để tính WPM, không còn correctKeysRef/totalKeysRef, không còn object GameState viết tay; xử lý phím đi qua typeRaceKey và số liệu qua getRaceStats. |
| AC-07 | Typecheck, lint và toàn bộ test hiện có vẫn đạt, gồm test race-reporter của phiếu trước. | Chạy pnpm typecheck, pnpm lint, pnpm test trong typing-adventure: không có lỗi. |

## Vấn đề

RacePage.processChar tự so ký tự, đếm phím, tính combo, dò từ vừa xong và xác định về đích. Công thức WPM và độ chính xác được chép hai lần trong cùng file. Engine đã có processKeypress và calculateLiveStats cho đúng các việc này. Trang còn dựng một GameState giả với wordBoundaries rỗng, mistakeMap rỗng và maxCombo bằng combo hiện tại chỉ để truyền cho WordDisplay và Keyboard. Điều này trái quy ước trong CLAUDE.md là web chỉ gọi hàm engine, không chép logic; sửa luật ở engine sẽ không tới chế độ đua.

## Cách làm

Refactor, không đổi hành vi, không sửa packages/game-engine (engine đã đủ hàm; engine.ts và index.ts đang bị phiếu khác sửa).

0. Làm sau phiếu ab67c031 vì cùng sửa trang đua. Đọc lại page.tsx sau khi phiếu đó đã vào; giữ nguyên cơ chế gửi tiến độ (race-reporter, dừng gửi khi về đích, bỏ gửi trùng). Chỉ thay nguồn số liệu đưa vào đó. Số dòng và tên biến dưới đây theo bản trước phiếu đó.

1. Viết docs/plans/20261224-trang-dua-dung-game-engine.md theo _template.md, đánh dấu approved.

2. Commit `test:` trước: apps/web/src/lib/multiplayer/__tests__/race-session.test.ts. Vitest web chạy môi trường node, nên phần logic phải nằm ở module thuần, không cần render trang.

3. Tạo apps/web/src/lib/multiplayer/race-session.ts (thuần, không React, `now` truyền từ ngoài vào):
- `createRaceState(text, level, startTime: number | null): GameState` = `{ ...createStateFromCustomText(text, level), text, wordBoundaries: computeWordBoundaries(text), startTime }`. Phải ghi đè text và wordBoundaries vì createStateFromCustomText lọc ký tự, còn text đua phải khớp từng ký tự với server. Không đặt errorMode (mặc định là block: gõ sai không tiến), không lấy errorMode từ settings.
- `getRaceStats(state, now)` trả `{ wpm, accuracy, timeSeconds }`: timeSeconds = (now - startTime)/1000, hoặc 0 khi startTime là null; wpm và accuracy lấy từ calculateLiveStats.
- `typeRaceKey(state, char, now)`: state.isFinished thì trả null; ngược lại gọi processKeypress và trả `{ state: newState, isCorrect, completedWord, finish }`. `finish` là getRaceStats(newState, now) khi newState.isFinished, ngược lại null.
- LƯU Ý: getCompletedWord của engine trả từ ở cả ký tự cuối của từ LẪN dấu cách ngay sau. Trang đua hiện chỉ đọc từ một lần, nên typeRaceKey phải trả completedWord = null khi char là ' '. Không sửa engine.

4. Sửa page.tsx:
- Bỏ localIndex, combo, finished, correctKeysRef, totalKeysRef, localIndexRef, effect đồng bộ ref và object GameState giả. Thay bằng một `gameStateRef` cùng một useState `gameState: GameState`, cập nhật cùng lúc qua `updateGameState(next)`; `finished` là `gameState.isFinished`.
- Effect khởi tạo khi `state.status` thành RACING: `updateGameState(createRaceState(state.text, level, startTime))` rồi tạo reporter. Effect chỉ phụ thuộc `state.status` để kết nối lại không làm mất tiến độ.
- `processChar` gọi `typeRaceKey(gameStateRef.current, char, Date.now())`; null thì bỏ qua. Có kết quả thì cập nhật state, nháy phím, phát âm thanh, đọc chữ hoặc `completedWord` theo soundMode.
- Khi `finish` khác null: phát âm thanh hoàn thành và gọi `reporter.finish()` một lần. Trang không gọi thẳng `sendFinish`/`sendProgress`; reporter gửi, đúng ràng buộc của test "race page wiring".
- Truyền `gameState` cho WordDisplay và Keyboard.

5. Sửa race-reporter.ts: phiếu ab67c031 đã chuyển công thức WPM chép tay từ trang sang file này. `read()` trả thẳng `GameState` của cuộc đua, số liệu lấy từ `getRaceStats(state, Date.now())`; bỏ `RaceTypingSnapshot` và option `startTime` vì state đã có. Giữ nhịp 250ms, `finish` một lần và `stop`. Trong race-reporter.test.ts chỉ đổi phần dựng `read()` theo interface mới, giữ nguyên các kiểm tra cũ, thêm test chạy reporter với state gõ qua typeRaceKey.

## Cách kiểm thử

Trong typing-adventure: `pnpm --filter @typing-adventure/web exec vitest run race-session`, rồi `pnpm typecheck`, `pnpm lint`, `pnpm test`.
Thử tay nếu có môi trường: `pnpm --filter @typing-adventure/web dev:ws`, mở hai trình duyệt với hai tài khoản, tạo và vào cùng phòng, cả hai bấm Sẵn sàng. Gõ sai một phím: con trỏ đứng yên, phím nháy sai, độ chính xác giảm. Gõ hết đoạn: hiện thẻ về đích với WPM, độ chính xác, thời gian; bảng kết quả hiện cùng số liệu. Bật chế độ đọc từ: mỗi từ chỉ đọc một lần.

## Rủi ro

- Trùng file page.tsx với phiếu ab67c031: phải làm sau và không được làm mất phần dừng gửi tiến độ, bỏ gửi trùng.
- Engine báo completedWord cả ở dấu cách; quên lọc thì mỗi từ bị đọc hai lần.
- createStateFromCustomText lọc ký tự; quên ghi đè text thì vị trí gõ có thể lệch với server.
- Khởi tạo lại state khi kết nối lại giữa cuộc đua sẽ làm mất tiến độ, nên effect chỉ phụ thuộc state.status.
- Bấm phím Backspace trên bàn phím ảo hiện bị tính là gõ sai trong chế độ đua. Giữ nguyên, ngoài phạm vi phiếu này.
- Luồng socket thật không có test tự động; phần nối trong trang dựa vào đọc code và thử tay.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/lib/multiplayer/race-reporter.ts`
- 25/12/2026: theo review PR, DEV viết lại phần bị cắt của bước 4 theo code đã làm, thêm bước 5, sửa tiêu đề và danh sách file; reporter đọc thẳng GameState thay vì dựng state giả.
- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-reporter.test.ts`
