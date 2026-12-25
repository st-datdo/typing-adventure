# wordsCompleted đếm mỗi từ hai lần, còn wordCount của kết quả là số từ của đề chứ không phải số từ đã gõ

## File thay đổi

- `docs/plans/20261225-dem-dung-so-tu-da-go.md`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/__tests__/words-completed.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/finished-word-count.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Gõ đúng hết đề "cat dog sun" thì wordsCompleted = 3; gõ đúng "cat " thì wordsCompleted = 1 và phím cách trả completedWord = null. | Vitest words-completed.test.ts: gõ từng phím qua processKeypress, kiểm wordsCompleted và completedWord của phím cách. |
| AC-02 | Mỗi từ được báo qua completedWord đúng một lần, tại chữ cái cuối, nên chế độ đọc từ vẫn đọc mỗi từ một lần. | Vitest words-completed.test.ts: gom mọi completedWord khác null khi gõ hết "cat dog sun", kết quả đúng bằng ['cat','dog','sun']. Đọc useGameEngine.ts: speakWord vẫn chỉ được gọi khi có completedWord. |
| AC-03 | Ván timeAttack dừng sau 2 từ trên đề 30 từ thì calculateResult trả wordCount = 2; dừng giữa từ thứ ba vẫn là 2; chưa gõ gì thì là 0. | Vitest words-completed.test.ts với state timeAttack có đề 30 từ, gọi calculateResult ở ba thời điểm đó. |
| AC-04 | Ván classic gõ hết đề có wordCount bằng số từ của đề ở cả năm chế độ block, fix1, fix2, fix3, free, kể cả khi gõ sai ở chữ cuối của một từ. | Vitest words-completed.test.ts dùng it.each trên ERROR_MODES: gõ sai chữ cuối của một từ, ở fix1–fix3 thì xoá rồi gõ lại, ở block thì gõ lại, ở free thì gõ tiếp; khi isFinished kiểm wordCount = số từ. |
| AC-05 | Ở fix1–fix3, từ còn lỗi chưa sửa không được tính; sửa xong và gõ lại thì được tính đúng một lần. | Vitest words-completed.test.ts: với fix2, gõ sai một chữ giữa từ rồi gõ đúng chữ cuối, wordsCompleted chưa tăng; processBackspace về chỗ sai và gõ lại đúng, wordsCompleted tăng đúng 1. |
| AC-06 | Ván challenge hết mạng sau khi gõ xong 2 từ chỉ cộng 2 vào totalWords của records-store, và mục lịch sử mới có wordCount = 2. | Vitest finished-word-count.test.ts: chạy game-store ở challenge, gõ đúng 2 từ rồi gõ sai 9 lần để hết mạng, gọi recordFinishedGame với result, đọc records.totalWords và history[0].wordCount. |

## Vấn đề

Trong engine.ts, getCompletedWord trả về từ ở cả chữ cái cuối (endIndex - 1) lẫn dấu cách sau nó (endIndex), nên processKeypress cộng wordsCompleted hai lần cho mỗi từ có dấu cách theo sau. CelebrationModal hiện thẳng số này ở ô "số từ hoàn thành" của timeAttack. Ngược lại, calculateResult gán wordCount = wordBoundaries.length, tức độ dài đề. Ván timeAttack hết giờ hoặc challenge hết mạng vẫn được tính đủ mọi từ của đề. recordFinishedGame và POST /api/sessions cộng số này vào totalWords, và trang hồ sơ hiển thị nó. Phía gọi đã phải tự vá bằng điều kiện char !== ' ' trong useGameEngine.

## Cách làm

Sửa gốc trong packages/game-engine/src/engine.ts, để wordsCompleted là nguồn duy nhất cho số từ đã gõ xong.

0. Viết docs/plans/20261225-dem-dung-so-tu-da-go.md theo _template.md, trạng thái approved. Commit `test:` trước, rồi commit sửa engine không đụng file test.

1. getCompletedWord: chỉ trả về từ khi charIndex === endIndex - 1, bỏ nhánh charIndex === endIndex. Bỏ qua boundary có word rỗng (đề có hai dấu cách liền nhau), vì endIndex - 1 của nó trùng dấu cách đứng trước.

2. processKeypress, nhánh gõ đúng: giữ cách cộng wordsCompleted như hiện tại. Phím cách giờ trả completedWord = null.

3. processKeypress, nhánh gõ sai: chế độ `free` cho con trỏ đi tiếp qua chữ sai và không sửa lại được. Khi limit === 0, advancesOnError và ký tự vừa qua là chữ cuối của từ (dùng lại getCompletedWord với state.currentIndex), cộng wordsCompleted thêm 1. completedWord trả ra vẫn là null để không đọc từ hay chạy hiệu ứng khi gõ sai. Quy ước: ở `free`, từ đã đi qua hết được tính là đã gõ, kể cả có chữ sai.
Các chế độ fix1/fix2/fix3 không cộng khi gõ sai hoặc khi còn lỗi chưa sửa. Bé xoá lỗi rồi gõ lại chữ cuối thì từ được cộng đúng một lần. processBackspace không cần sửa, vì nó không bao giờ xoá lùi qua từ đã được cộng.

4. calculateResult: wordCount = state.wordsCompleted thay cho wordBoundaries.length.

Không sửa CelebrationModal, record-finished-game.ts, records-store, GameEngine.tsx, API sessions và trang hồ sơ: chúng đã dùng wordsCompleted hoặc result.wordCount nên tự đúng theo. Không đổi types.ts. game-store.resetGame dùng wordBoundaries.length làm độ dài đề, giữ nguyên.
Điều kiện `char !== ' '` trong useGameEngine.ts trở thành thừa nhưng vô hại. Giữ nguyên vì ba phiếu đang chạy cùng sửa file đó.

Test engine đặt ở file mới words-completed.test.ts, dùng createStateFromCustomText và ghi đè gameMode/errorMode để đề cố định. Test web ở file mới finished-word-count.test.ts: chạy game-store thật, đưa result vào recordFinishedGame, rồi đọc totalWords và history[0].wordCount; stub loc

## Cách kiểm thử

Chạy trong typing-adventure/:
1. pnpm --filter @typing-adventure/game-engine exec vitest run words-completed
2. pnpm --filter @typing-adventure/web exec vitest run finished-word-count
3. pnpm test, pnpm typecheck, pnpm lint: không lỗi, test cũ vẫn xanh.
Thử tay (tuỳ chọn): pnpm dev, chơi timeAttack, gõ xong vài từ rồi chờ hết giờ. Ô số từ hoàn thành phải bằng số từ đã gõ và bằng phần tăng của totalWords trong localStorage typingAdventure_records.

## Rủi ro

- totalWords và wordCount đã lưu trước đây (localStorage và DB) vẫn là số cũ, có thể cao hơn thực tế. Phiếu này không sửa dữ liệu cũ vì không đủ thông tin để tính lại.
- Ở chế độ free, từ có chữ sai vẫn được tính. Đây là lựa chọn để ván classic gõ hết đề luôn bằng số từ của đề.
- Phiếu 7a74aec6 cũng sửa engine.ts, nên làm sau và rebase; nếu phiếu đó thêm chỗ dùng wordCount hoặc wordBoundaries thì kiểm lại.
- Phiếu efb6ee1f chuyển trang đua sang game-engine; nếu nó dựa vào completedWord ở phím cách thì hành vi sẽ đổi, cần chạy lại test của race-session khi gộp.
