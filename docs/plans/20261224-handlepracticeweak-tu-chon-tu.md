# handlePracticeWeak tự chọn từ trong UI với 10 từ cứng, không luyện đúng phím yếu

## File thay đổi

- `docs/plans/20261224-luyen-dung-phim-yeu.md`
- `typing-adventure/packages/game-engine/src/weak-practice.ts`
- `typing-adventure/packages/game-engine/src/words.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/weak-practice.test.ts`
- `typing-adventure/apps/web/src/stores/game-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-weak-practice.test.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Với từng phím a-z và cả 3 cấp độ, `generateWeakKeyWords([phím], 10, level, rand)` trả đúng 10 từ, từ nào cũng chứa phím đó và thuộc `WORDS[level]` hoặc `CAMPAIGN_WORDS`. | Vitest `weak-practice.test.ts`: lặp a-z × easy/medium/hard với rand có seed; có ca riêng cho `q` và `z`. |
| AC-02 | Phím yếu là số hoặc ký hiệu thì từ nào sinh ra cũng chứa phím đó, và `text` của `createWeakPracticeState` vẫn giữ nguyên phím. | Vitest: ca riêng cho `7` và `;`, thêm vòng lặp qua mọi ký tự trong `chars` của các bài số, ký hiệu và numpad trong `LESSONS`; kiểm cả mảng từ lẫn `state.text`, và `wordBoundaries` bằng `computeWordBoundaries(text)`. |
| AC-03 | Với nhiều phím yếu, mỗi từ chứa ít nhất một phím yếu và phím nào cũng xuất hiện trong bài, kể cả khi `wordCount` nhỏ hơn số phím. | Vitest: `createWeakPracticeState(['q','z','7',';','a'], 'easy', 3, rand)` có ít nhất 5 từ và chứa đủ 5 phím. |
| AC-04 | Danh sách phím rỗng, hoặc chỉ gồm chuỗi không hợp lệ (rỗng, khoảng trắng), trả đúng số từ yêu cầu lấy từ `WORDS[level]`, không ném lỗi. | Vitest: gọi với `[]` và `['', ' ']`, kiểm số từ và từng từ thuộc `WORDS[level]`. |
| AC-05 | Hàm sinh từ là thuần: cùng chuỗi `rand` cho cùng kết quả, không gọi `Math.random`, và vẫn kết thúc đúng khi `rand` luôn trả 0 hoặc 1. | Vitest: chạy hai lần cùng seed rồi so sánh; `vi.spyOn(Math, 'random')` không bị gọi; chạy với `() => 0` và `() => 1`, không có từ nào chứa `undefined`. |
| AC-06 | `startWeakPractice(['7', ';'], 'easy', 10)` trong game store mở ván mới có cả `7` và `;`, giữ `errorMode` đã chọn, đóng màn kết quả, và gõ đúng hết bài thì ván kết thúc. | Vitest `game-store-weak-practice.test.ts`: đặt `errorMode`, gọi action, kiểm `text`, `errorMode`, `result === null`, `showCelebration === false`; gõ lần lượt từng ký tự của `text` rồi kiểm `isFinished`. |
| AC-07 | `GameEngine.tsx` không còn danh sách từ viết cứng hay logic lọc từ; `handlePracticeWeak` chỉ gọi `startWeakPractice` với cấp độ và số từ trong cài đặt rồi focus ô nhập. | Đọc `handlePracticeWeak` trong `GameEngine.tsx`: không còn `allWords`, `matching`; `pnpm typecheck` qua. |

## Vấn đề

Logic chọn từ cho nút "Luyện chữ yếu" nằm trong component `GameEngine.tsx`, trái quy ước luật chơi chỉ ở `packages/game-engine`. Hàm dùng 10 từ tiếng Anh viết cứng; phím không có trong các từ này (q, z, v, x, k, số, ký hiệu) thì rơi về nguyên danh sách mặc định, không chứa phím yếu. Bài số/ký hiệu còn bị chặn thêm vì `createStateFromCustomText` xoá mọi ký tự ngoài a-z.

## Cách làm

Đưa toàn bộ việc chọn từ cho "Luyện chữ yếu" vào engine. Store chỉ gọi engine, component chỉ gọi store.

0. Viết `docs/plans/20261224-luyen-dung-phim-yeu.md` theo `_template.md`, trạng thái `approved`. Commit `test:` (2 file test) trước, rồi mới commit code; commit code không sửa file test. Không thêm comment vào code.

1. `packages/game-engine/src/words.ts`: chỉ thêm `export` cho hàm `pickIndex` có sẵn (đã kẹp trường hợp rand trả 1). Không đưa ra `index.ts`.

2. Tạo `packages/game-engine/src/weak-practice.ts`, thuần, không gọi `Math.random`. Import `WORDS`, `LESSONS`, `pickIndex` từ `./words`; `CAMPAIGN_WORDS` từ `./campaign`; `computeWordBoundaries`, `createStateFromCustomText` từ `./engine`. Không để engine.ts hay words.ts import ngược lại (tránh vòng). Không đặt vòng lặp hay bảng dựng sẵn ở cấp module, tính trong hàm.

   `generateWeakKeyWords(weakKeys: readonly string[], count: number, level: Level, rand: () => number): string[]`
   - Lọc phím: chỉ giữ chuỗi đúng 1 ký tự, không phải khoảng trắng; bỏ trùng, giữ thứ tự.
   - Kho từ = hợp không trùng của `WORDS[level]` và `CAMPAIGN_WORDS`. Kho này có đủ a-z ở cả 3 cấp (z: zoo, zebra; q: quiet, quilt, quite), nên bé cấp dễ không gặp từ quá dài.
   - Danh sách phím rỗng sau khi lọc: trả `count` từ chọn bằng `rand` từ `WORDS[level]`.
   - Có phím: từ thứ i dành cho phím `keys[i % keys.length]`, trả đúng `count` từ:
     - a-z: chọn trong các từ của kho có chứa phím.
     - 0-9: nhóm 2–3 chữ số ngẫu nhiên, đặt phím yếu vào một vị trí ngẫu nhiên.
     - A-Z (có thể đến từ gói từ): chọn từ bắt đầu bằng chữ thường tương ứng rồi viết hoa chữ đầu; không có thì ghép phím + một từ trong kho.
     - Ký tự khác: chọn trong `drills` của `LESSONS` có chứa phím (vd `a;b`, `yes/no`); không còn lựa chọn thì ghép một từ trong kho + phím (vd `cat;`).
   - Tránh hai từ liền nhau giống hệt khi còn lựa chọn khác: loại từ vừa sinh khỏi danh sách ứng viên trước khi chọn. Không dùng vòng lặp thử lại, vì `rand` cố định sẽ làm treo.

   `cre

## Cách kiểm thử

Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run weak-practice`
- `pnpm --filter @typing-adventure/web exec vitest run game-store`
- `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). Test cũ, nhất là `engine-setup.test.ts`, phải qua mà không sửa.

Thử tay nếu chạy được app (`pnpm dev`): vào chế độ bài học, chọn bài Symbols, cố gõ sai ở `;` hoặc `/`, gõ xong bài, bấm "Luyện chữ yếu". Bài mới phải chứa đúng các ký hiệu vừa sai. Lặp lại với bài Numbers 3-8.

## Rủi ro

- `GameEngine.tsx` đang được 3 phiếu khác sửa; `game-store.ts` và `index.ts` trùng với phiếu timeAttack (fa720e88). Chỉ sửa đúng vùng nêu trong plan để dễ gộp. `after` chỉ ghi được một id nên chọn phiếu tách mã, vì nó có thể đổi cấu trúc `GameEngine.tsx` nhiều nhất.
- Bài luyện chạy ở chế độ `classic`, nên phím sai từ bài Numpad sẽ được chỉ dẫn trên bàn phím chính (vd `*` là Shift+8). Bé vẫn gõ được bằng numpad. Giữ bàn phím numpad cho bài luyện nằm ngoài phiếu này.
- Số từ giờ theo cài đặt của bé thay vì tối đa 10 như trước.
- Bấm "Chơi lại" sau bài luyện vẫn mở ván classic thường như hiện nay, không lặp lại bài luyện.
- `weak-practice.ts` import `campaign.ts` và `engine.ts`; không được để hai file đó import ngược lại.
