# Đang chọn gói từ thì chế độ bài học gõ từ của gói, và đổi mức độ đẩy bé về bài đầu tiên

## File thay đổi

- `docs/plans/20261225-bai-hoc-khong-lay-goi-tu.md`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts`
- `typing-adventure/apps/web/src/stores/game-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-lesson-pack.test.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/layout/WordPackField.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/WordPackField.test.tsx`
- `typing-adventure/apps/web/e2e/lesson-word-pack.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | createInitialState ở chế độ lesson bỏ qua customWords: đề sinh từ đúng bài theo lessonIndex, không chứa từ nào của gói. | engine-setup.test.ts: gọi với 'lesson', customWords ['zebra','koala'], cho bài hàng trên và một bài số hoặc drill; mọi ký tự hoặc mục thuộc bài đó, không có 'zebra'/'koala'. |
| AC-02 | Classic, timeAttack và challenge vẫn dùng gói từ khi có customWords. | engine-setup.test.ts: các test gói từ cho classic và timeAttack vẫn xanh, có test riêng cho challenge; mọi từ của đề nằm trong gói. |
| AC-03 | Đang ở bài học có truyền gói từ, chơi lại vẫn ra đề của đúng bài đó và giữ lessonIndex. | game-store-lesson-pack.test.ts: startGame('lesson', ..., 1, 60, pack) rồi gọi lại cùng tham số, và gọi resetGame(); cả hai lần lessonIndex = 1 và đề chỉ gồm ký tự của LESSONS[1]. |
| AC-04 | Đổi mức độ từ menu hoặc bấm thử mức cao hơn khi đang ở bài thứ 3 giữ lessonIndex = 2, đổi level và vẫn ra đề của bài đó; ở timeAttack giữ nguyên thời lượng. | game-store-lesson-pack.test.ts: test changeLevel cho lesson index 2 và timeAttack 120 giây. Đọc GameEngine.tsx: handleLevelChange và handleTryLevel đều gọi changeLevel, không còn truyền 0 làm lessonIndex. |
| AC-05 | Vào bài học rồi quay lại classic hoặc timeAttack thì gói từ đã chọn vẫn được chọn trong menu và đề lấy từ gói. | e2e lesson-word-pack.spec.ts: mock một gói, chọn gói ở classic, sang Bài học (đề không có từ của gói), quay lại classic: #nav-pack vẫn là gói đó và mọi từ của đề thuộc gói; lặp lại với timeAttack. |
| AC-06 | Ở chế độ bài học, menu không hiện ô chọn gói từ; ở classic, timeAttack và challenge ô này vẫn hiện với gói đang chọn. | WordPackField.test.tsx dùng renderToStaticMarkup: lesson cho chuỗi rỗng; ba chế độ còn lại có id nav-pack và option đang chọn; danh sách gói rỗng cho chuỗi rỗng. |

## Vấn đề

createInitialState ưu tiên customWords hơn mọi chế độ. Trong GameEngine, handleModeChange, handlePlayAgain, handleLevelChange, handleTryLevel và handleWordPackChange đều truyền selectedWordPackWords kể cả khi chế độ là lesson, còn handleLessonChange thì không. Hậu quả: bé vào bài học khi đang chọn gói từ sẽ thấy phần giới thiệu bài hàng phím nhưng phải gõ từ của gói. Chọn bài khác thì đúng, bấm chơi lại thì sai trở lại. Ngoài ra handleLevelChange và handleTryLevel ghi cứng lessonIndex = 0, nên đổi mức khi đang ở bài khác sẽ quay về bài đầu.

## Cách làm

Đã xác nhận lỗi trong code: `createInitialState` xét `customWords` trước mọi chế độ, còn `handleLevelChange` và `handleTryLevel` truyền cứng lessonIndex = 0.

0. Viết `docs/plans/20261225-bai-hoc-khong-lay-goi-tu.md` theo `_template.md`, trạng thái `approved`. Commit `test:` trước, rồi mới commit sửa code; commit sửa code không đụng file test. Không thêm comment vào code.

1. `packages/game-engine/src/engine.ts`: trong `createInitialState`, xét chế độ `lesson` TRƯỚC nhánh `customWords`. Luật nằm một chỗ trong engine nên mọi lối vào (đổi chế độ, chơi lại, resetGame, đổi mức) đều đúng. Giữ nguyên classic, timeAttack, challenge (challenge vẫn dùng gói từ). Nếu phiếu 7a74aec6 đã sửa nhánh lesson (bài đoạn văn) thì giữ nguyên nội dung nhánh đó, chỉ đổi thứ tự ưu tiên. Không đổi chữ ký hàm.

2. `engine-setup.test.ts`: test 'custom words win over lesson and challenge modes' đang khoá hành vi sai. Tách thành: challenge vẫn dùng gói từ; lesson bỏ qua gói từ. Dùng từ trong gói không có trong WORDS (vd 'zebra', 'koala') và dùng cả bài chữ lẫn bài số hoặc drill.

3. `apps/web/src/stores/game-store.ts`: thêm action `changeLevel(level: Level, wordCount: number, customWords?: string[])`. Action đọc `gameState` hiện tại qua `get()` rồi gọi `get().startGame(gameState.gameMode, level, wordCount, gameState.lessonIndex, gameState.timeAttackDuration, customWords)`. `startGame` vẫn lưu `customWords` như cũ.

4. `GameEngine.tsx`: `handleLevelChange` và `handleTryLevel` gọi `settings.setLevel(level)` rồi `gameStore.changeLevel(level, settings.wordCount, selectedWordPackWords)`; `handleTryLevel` vẫn gọi `focusInput()`. Cập nhật mảng deps. Các handler khác giữ nguyên: vẫn truyền `selectedWordPackWords`, engine tự bỏ qua khi là lesson. KHÔNG xoá `selectedWordPackId`/`selectedWordPackWords` khi vào bài học, để quay lại classic/timeAttack vẫn áp dụng gói.

5. Menu: tách khối chọn gói từ của `SideNav.tsx` thành component thuần `components/layout/WordPackField.tsx`, props `{ gameMode, wordPacks, 

## Cách kiểm thử

Chạy trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/game-engine exec vitest run engine-setup`
- `pnpm --filter @typing-adventure/web exec vitest run game-store-lesson-pack WordPackField`
- `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi)
- E2E, sau khi nạp `.wt-env` để có PORT: `pnpm --filter @typing-adventure/web test:e2e lesson-word-pack.spec.ts kr-sidenav.spec.ts`

Kiểm tay: chọn một gói từ ở classic, sang Bài học, chọn bài thứ 3, bấm chơi lại rồi đổi mức độ. Đề phải luôn thuộc bài thứ 3 và menu không có ô gói từ. Quay lại classic thì gói từ vẫn áp dụng.

## Rủi ro

- Nhiều phiếu đang chạy sửa cùng file. `after` chỉ ghi được một phiếu nên chọn 7a74aec6 (đụng `engine.ts` và `SideNav.tsx`). `GameEngine.tsx` còn bị 224f7cdb, 2712f854, 84760bba, c300e66a, 6e192684 sửa, và `engine.ts` bị d1bcddb9 sửa: DEV phải đọc bản mới nhất, giữ thay đổi của các phiếu đó.
- 2712f854 và 7a74aec6 có thể đổi danh sách hoặc thứ tự bài: test lấy ký tự từ LESSONS thay vì chép cứng nội dung bài.
- Có một test cũ bị đổi kỳ vọng có chủ đích (gói từ thắng lesson); phần challenge của test đó phải được giữ.
- Đề sinh ngẫu nhiên: test chỉ kiểm tập ký tự hoặc tập từ, không so chuỗi cụ thể.
- Ẩn ô gói từ trong bài học nghĩa là muốn đổi gói phải sang chế độ khác. Đây là chủ đích, vì gói không có tác dụng trong bài học.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/packages/game-engine/src/__tests__/lesson-passages.test.ts`
