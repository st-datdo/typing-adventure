# "Chơi lại" sau bài luyện phím yếu hoặc văn bản tự nhập lại mở ván từ ngẫu nhiên

## File thay đổi

- `docs/plans/20261225-choi-lai-dung-bai.md`
- `typing-adventure/apps/web/src/stores/game-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-play-again.test.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-error-mode.test.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-practice-exit.test.tsx`
- `typing-adventure/apps/web/e2e/play-again-source.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | AC-01: Sau ván văn bản tự nhập, cả nút "Chơi lại" ở màn kết quả và nút bắt đầu lại trên thanh đầu đều mở ván có `text` giống hệt ván trước, `currentIndex` 0 và `startTime` null; chơi lại nhiều lần liên tiếp vẫn vậy. | Vitest `game-store-play-again.test.ts`: `startCustomGame('con meo', 'easy')`, gõ hết, `resetGame('easy', 10)` hai lần, so `text`. Playwright `play-again-source.spec.ts`: nhập "con meo", gõ xong bấm "Chơi lại", so chữ; gõ dở rồi bấm nút bắt đầu lại, so chữ. |
| AC-02 | AC-02: Sau ván luyện phím yếu, chơi lại mở ván luyện mới chứa đủ mọi phím yếu của ván trước, kể cả khi ván luyện vừa rồi không gõ sai phím nào. | Vitest `game-store-play-again.test.ts`: `startWeakPractice(['7', ';', 'q'], 'easy', 10)`, gõ đúng hết, `resetGame('easy', 10)`; `text` chứa cả ba phím và có 10 từ. |
| AC-03 | AC-03: Ván thường chơi lại giữ chế độ, bài học, thời lượng và gói từ, đồng thời dùng mức độ và số từ truyền vào. | Vitest cùng file: chạy `resetGame` sau `startGame` với lesson (lessonIndex 2), timeAttack (120 giây) và classic có `customWords`; kiểm `gameMode`, `lessonIndex`, `timeAttackDuration`, `level`, số từ, và mọi từ của ván classic đều thuộc gói. |
| AC-04 | AC-04: Đổi chế độ, bài học, mức độ, thời lượng hoặc gói từ sau bài tự nhập hay bài phím yếu thì nguồn cũ bị quên; lần chơi lại kế tiếp là ván thường. | Vitest cùng file: với từng nguồn custom và weak, gọi `startGame` rồi `resetGame`; kiểm `source.kind` là 'normal' và các từ thuộc gói từ đã truyền. Đọc `GameEngine.tsx`: các handler đổi lựa chọn đều gọi `startGame`. |
| AC-05 | AC-05: Với cả ba nguồn, ván chơi lại dùng `errorMode` đang chọn, `result` là null, `showCelebration` là false và `isPlaying` là false. | Vitest cùng file, dạng bảng cho ba nguồn: hoàn thành ván, `setErrorMode('fix2')`, `resetGame`, kiểm bốn giá trị. Test EM-07 trong `game-store-error-mode.test.ts` vẫn xanh. |
| AC-06 | AC-06: Chỉ còn một hàm chơi lại là `resetGame` trong game store; `useGameEngine` không còn khai báo hay trả về `resetGame`, và `handlePlayAgain` chỉ gọi hàm của store rồi focus ô nhập. | Tìm `resetGame` trong `apps/web/src`: ngoài test chỉ thấy ở `game-store.ts` và lời gọi trong `GameEngine.tsx`. `pnpm typecheck` và `pnpm lint` không có lỗi. |
| AC-07 | AC-07: Đang ở bài tự nhập hoặc bài phím yếu, bấm thẻ chế độ "Cổ điển" trong menu mở ván từ ngẫu nhiên bình thường; đang ở ván thường, bấm lại chế độ đang chọn vẫn không đổi ván. | Vitest `SideNav-practice-exit.test.tsx`: render SideNav mở với `gameMode='classic'`, bấm thẻ Cổ điển; `onModeChange` được gọi khi nguồn là custom và weak, không được gọi khi nguồn là normal. |

## Vấn đề

`handlePlayAgain` trong `GameEngine.tsx` luôn gọi `startGame` với `gameMode` hiện tại. Bài luyện phím yếu và văn bản tự nhập đều chạy ở `classic`, nên bấm "Chơi lại" hoặc nút bắt đầu lại sẽ bỏ bài đang luyện và ra từ ngẫu nhiên. Plan của phiếu luyện phím yếu đã ghi rõ hành vi này là phần chưa làm. Ngoài ra có ba bản chơi lại: `resetGame` trong store, `resetGame` trong `useGameEngine` và `handlePlayAgain`. `GameEngine` lấy `resetGame` từ hook nhưng không dùng, và cả hai bản `resetGame` cũng không nhớ nguồn của bài.

## Cách làm

Mục tiêu: game store nhớ nguồn của ván hiện tại; `resetGame` trong store là hàm chơi lại duy nhất.

0. Đọc lại code sau khi các phiếu trước đã merge (nhất là 3af7c674 và 4193c2de), vì số dòng và chữ ký có thể đã đổi. Viết `docs/plans/20261225-choi-lai-dung-bai.md` theo `_template.md`, trạng thái approved. Không sửa hai plan cũ.

1. Commit `test:` trước: thêm các test nêu trong tiêu chí. Trong `game-store-error-mode.test.ts` chỉ đổi lời gọi `store().resetGame()` thành `store().resetGame('easy', 5)`, giữ nguyên kỳ vọng. Commit `feat:`/`fix:` sau đó không sửa file test.

2. `game-store.ts`:
- Thêm type `GameSource = { kind: 'normal' } | { kind: 'custom'; text: string } | { kind: 'weak'; keys: string[] }` và field `source`, ban đầu `{ kind: 'normal' }`.
- `startGame` đặt `source` là normal. `startCustomGame` lưu text gốc người dùng nhập. `startWeakPractice` lưu bản sao mảng phím yếu.
- Đổi thành `resetGame: (level: Level, wordCount: number) => void`. Hàm rẽ theo `source.kind`: custom gọi `get().startCustomGame(source.text, level)`; weak gọi `get().startWeakPractice(source.keys, level, wordCount)`; normal gọi `get().startGame(gameState.gameMode, level, wordCount, gameState.lessonIndex, gameState.timeAttackDuration, customWords)`. Không chép lại logic tạo state, không còn dùng `wordBoundaries.length` làm số từ.
- Nguồn chỉ nằm trong bộ nhớ, không persist.

3. `GameEngine.tsx`: `handlePlayAgain` chỉ gọi `useGameStore.getState().resetGame(settings.level, settings.wordCount)` rồi `focusInput()`; sửa dependency tương ứng. Bỏ `resetGame` khỏi phần destructure của `useGameEngine()`. Nút "Chơi lại" và nút bắt đầu lại vẫn dùng chung `handlePlayAgain`. Các handler đổi chế độ, bài, mức, thời lượng, gói từ vẫn gọi `startGame`, nhờ đó tự quên nguồn cũ.

4. `useGameEngine.ts`: xoá `resetGame`, bỏ khỏi object trả về; bỏ `cancel: cancelSpeech` nếu không còn nơi dùng. Giữ mọi phần khác.

5. `SideNav.tsx`: hiện bấm lại đúng chế độ đang chọn bị bỏ qua. Khi nút bắt đầu lại giữ bài tự nhập, 

## Cách kiểm thử

Trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/web exec vitest run game-store SideNav`
2. `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`
3. `pnpm --filter @typing-adventure/web test:e2e play-again-source kr-result kr-sidenav`

Thử tay với `pnpm dev`:
- Mở trang chơi, nhập văn bản "con meo", gõ xong rồi bấm "Chơi lại": vẫn là "con meo". Gõ vài chữ rồi bấm nút bắt đầu lại: vẫn là "con meo".
- Mở menu, bấm "Cổ điển": ra từ ngẫu nhiên; bấm bắt đầu lại vẫn ra ván thường.
- Cố ý gõ sai vài phím, bấm "Luyện chữ yếu", gõ hết rồi bấm "Chơi lại": bài mới vẫn có đủ các phím đó.

## Rủi ro

- `GameEngine.tsx`, `useGameEngine.ts` và `SideNav.tsx` đang được nhiều phiếu khác sửa, dễ xung đột khi merge. Giữ diff nhỏ, không sắp xếp lại code xung quanh.
- Phiếu 4193c2de đổi nhãn bài tự nhập và bài phím yếu; nếu merge trước, chơi lại phải giữ nhãn đó. Gọi lại `startCustomGame` và `startWeakPractice` thay vì tự dựng state sẽ bảo đảm việc này.
- Phiếu f26888fa đổi cách làm sạch văn bản; lưu text gốc và dùng "con meo" không dấu trong test để không phụ thuộc phiếu đó.
- Nút bắt đầu lại không còn đưa bé ra khỏi bài tự nhập; thiếu phần sửa SideNav (AC-07) thì bé khó quay về từ ngẫu nhiên khi vẫn ở chế độ Cổ điển.
- Gói từ của ván thường khi chơi lại lấy từ `customWords` trong store thay cho state của component; cần kiểm sau khi phiếu 3af7c674 đổi cách bài học xử lý gói từ.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/stores/__tests__/game-store-lesson-pack.test.ts`
