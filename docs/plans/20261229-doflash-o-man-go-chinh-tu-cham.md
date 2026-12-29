# doFlash ở màn gõ chính tự chấm đúng/sai: phím bị chặn vẫn nháy xanh, chạm phím ảo thì không nháy

## File thay đổi

- `docs/plans/20261229-nhay-phim-theo-engine.md`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/hooks/__tests__/useGameEngine-key-result.test.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/GameEngine-key-flash.test.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Ở chế độ fix1, fix2 và fix3, khi needsBackspace đang chặn, bấm đúng ký tự kế tiếp thì kết quả dùng để nháy là sai (đỏ), không phải đúng (xanh), và playWrong được gọi. | Trong typing-adventure: pnpm --filter @typing-adventure/web exec vitest run useGameEngine-key-result. Có ca cho cả ba chế độ: gõ sai đủ giới hạn, khẳng định needsBackspace là true, bấm gameState.text[currentIndex], onKeyResult nhận (char, false), playWrong được gọi và currentIndex không đổi. |
| AC-02 | Chạm phím ảo ở màn gõ chính báo nháy đúng một lần mỗi lần chạm: đúng khi trúng ký tự cần gõ, sai khi trật. Chạm Backspace không báo nháy. | pnpm --filter @typing-adventure/web exec vitest run GameEngine-key-flash. Render GameEngine, gọi onKeyClick lấy từ Keyboard đã mock với phím đúng, phím sai và 'Backspace'; kiểm callback mà GameEngine truyền vào useGameEngine được gọi 1 lần với true, 1 lần với false, và 0 lần cho Backspace. |
| AC-03 | Ở chế độ block và free, phím đúng báo đúng và phím sai báo sai như trước, kể cả phím cách. | pnpm --filter @typing-adventure/web exec vitest run useGameEngine-key-result. Có ca block và free với văn bản có dấu cách, kiểm cặp (char, isCorrect) của từng lần bấm. |
| AC-04 | GameEngine.tsx không còn so ký tự với gameState.text để biết đúng sai; doFlash nhận isCorrect từ useGameEngine, và gõ bàn phím thật chỉ nháy một lần mỗi phím. | Đọc GameEngine.tsx: doFlash không đọc useGameStore hay text[currentIndex]; doFlash chỉ được truyền vào useGameEngine, không còn được gọi trong handleInput, handleKeydown hay handleKeyClick; cả ba vẫn gọi handleKeypress. |
| AC-05 | Các hành vi sẵn có của useGameEngine và Keyboard không đổi, code qua kiểm kiểu và lint. | Trong typing-adventure: pnpm --filter @typing-adventure/web exec vitest run useGameEngine-play-again Keyboard.test keyboard-visual; pnpm --filter @typing-adventure/web typecheck (chạy db:generate trước nếu thiếu Prisma client); pnpm --filter @typing-adventure/web lint không có error. |

## Vấn đề

Trong GameEngine.tsx, doFlash tự so char với gs.text[currentIndex] thay vì dùng isCorrect do engine trả về. Ở chế độ sửa lỗi fix1–fix3, khi needsBackspace đang chặn, processKeypress luôn trả isCorrect: false, nhưng doFlash vẫn nháy xanh nếu bé bấm đúng ký tự kế tiếp, trong khi âm thanh báo sai. Ngoài ra handleKeyClick (chạm phím ảo) chỉ gọi handleKeypress nên không có nháy phím. Màn đua và Bản đồ phiêu lưu đã làm đúng: nháy theo kết quả của engine cho mọi nguồn nhập. Việc chép luật ra UI cũng trái quy ước luật chơi chỉ nằm trong game-engine.

## Cách làm

Đã xác nhận trong code: doFlash (GameEngine.tsx dòng 233-241) tự so char với gs.text; handleKeyClick (dòng 444) không gọi doFlash. Mọi nguồn nhập (input ẩn, phím cách, phím ảo) đều đi qua handleKeypress của useGameEngine, nên phát kết quả từ đó là đủ.

1. Viết docs/plans/20261229-nhay-phim-theo-engine.md theo docs/plans/_template.md, trạng thái approved.

2. Commit `test:` trước, commit `fix:` sau; commit fix không sửa file test.

3. useGameEngine.ts: thêm tham số tuỳ chọn `useGameEngine(onKeyResult?: (char: string, isCorrect: boolean) => void)`. Trong handleKeypress, ngay sau `const { isCorrect, ... } = gameStore.handleKeypress(char)`, gọi `onKeyResult?.(char, isCorrect)`; thêm onKeyResult vào deps. Ván đã xong thì vẫn return sớm, không gọi. KHÔNG thêm khoá vào object trả về (test AC-06 trong useGameEngine-play-again.test.tsx khoá danh sách này) và giữ tham số là tuỳ chọn vì test đó gọi useGameEngine() không tham số.

4. GameEngine.tsx: đưa flashIdRef, state lastKeyFlash và doFlash lên trước lời gọi useGameEngine. Đổi thành `doFlash(char, isCorrect)` giống màn đua: chỉ đổi tên phím, tăng id, setLastKeyFlash; useCallback deps []. Gọi `useGameEngine(doFlash)`. Bỏ hai lời gọi doFlash trong handleInput và handleKeydown, bỏ doFlash khỏi deps của effect đó. handleKeyClick giữ nguyên, tự có nháy qua hook; không gọi doFlash thêm lần nữa để tránh nháy đôi.

5. Không sửa packages/game-engine, Keyboard.tsx, màn đua hay AdventurePlay: chúng đã đúng.

6. Test: apps/web chạy Vitest môi trường node, KHÔNG có jsdom hay testing-library. Đừng thêm dependency. Dùng cách sẵn có: renderToStaticMarkup với component Probe rồi gọi hàm lấy ra (xem useGameEngine-play-again.test.tsx, gồm cả mock useSound/useSpeech).
- useGameEngine-key-result.test.tsx: truyền spy onKeyResult; dựng văn bản bằng setErrorMode + startCustomGame.
- GameEngine-key-flash.test.tsx: mock '../Keyboard' để bắt prop onKeyClick; mock '@/hooks/useGameEngine' bọc bản thật (importActual), ghi lại callback GameEngine truyền 

## Cách kiểm thử

Trong typing-adventure, chạy: pnpm --filter @typing-adventure/web exec vitest run useGameEngine-key-result GameEngine-key-flash useGameEngine-play-again Keyboard.test keyboard-visual; rồi typecheck và lint của gói web. Đọc GameEngine.tsx để xác nhận luồng nháy.
Khi có trình duyệt (ngoài sandbox): bật chế độ sửa 1 lỗi, gõ sai một phím rồi bấm đúng ký tự kế tiếp: phím nháy đỏ, tiếng báo sai. Chạm phím ảo đúng và sai: phím nháy xanh và đỏ.

## Rủi ro

- Test chạy ở môi trường node nên không thấy class nháy thật trên phím; phần Keyboard nhận lastKeyFlash rồi đổi class không bị sửa.
- Nếu DEV vừa truyền doFlash vào hook vừa giữ lời gọi cũ thì mỗi phím nháy hai lần; tiêu chí 4 chặn việc này.
- doFlash phải ổn định (deps []), nếu không handleKeypress đổi mỗi lần render và listener bị gắn lại liên tục.
- Thay đổi nhỏ có chủ ý: bị chặn ở cuối văn bản thì nay nháy đỏ (trước không nháy); ván đã kết thúc thì không nháy nữa.
- Ngoài phạm vi: chạm phím ở cụm phím số sẽ nháy phím số cùng ký tự ở hàng phím chính, vì Keyboard chưa hỗ trợ nháy cho cụm này; gõ bàn phím số thật hiện cũng như vậy.
