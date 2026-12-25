# Văn bản tự nhập bị xoá chữ có dấu, số và dấu câu: "Con mèo" thành "con mo"

## File thay đổi

- `docs/plans/20261225-van-ban-tu-nhap-giu-noi-dung.md`
- `typing-adventure/packages/game-engine/src/custom-text.ts`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/custom-text.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts`
- `typing-adventure/apps/web/src/components/game/CustomTextModal.tsx`
- `typing-adventure/apps/web/e2e/custom-text.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | createStateFromCustomText('Con mèo ngồi trên mái nhà', 'easy').text bằng 'con meo ngoi tren mai nha'; 'Đi đâu đó' thành 'di dau do'. | Vitest trong custom-text.test.ts gọi createStateFromCustomText với hai chuỗi này. |
| AC-02 | Chữ số và mọi dấu câu có trong LESSONS (chars và drills) được giữ nguyên: '12+7=19' giữ nguyên, 'hi, bạn.' thành 'hi, ban.'. | Vitest: hai ca cụ thể, cộng một ca duyệt mọi ký tự ASCII không phải chữ cái trong LESSONS và kiểm cleanCustomText giữ nguyên. |
| AC-03 | Cùng một văn bản tiếng Việt ở dạng NFC và NFD cho cùng một kết quả. | Vitest: so sánh cleanCustomText(s.normalize('NFC')) với cleanCustomText(s.normalize('NFD')) trên câu có đủ dấu thanh, ă â ê ô ơ ư đ. |
| AC-04 | Văn bản sau khi làm sạch còn dưới 2 ký tự (rỗng, chỉ khoảng trắng, chỉ emoji) thì nút Bắt đầu bị khoá; '123' thì bấm được và ván có bài '123'. | Vitest: getCustomTextInfo('🐱🎉').canStart là false, '123' là true. E2E custom-text.spec.ts: điền emoji thì nút 'Bắt đầu luyện' disabled; điền '123' rồi bắt đầu thì màn gõ hiện '123'. |
| AC-05 | Số từ và số ký tự trong modal khớp với bài sẽ gõ và lấy từ hàm của engine: 'Mèo 🐱 con' hiện 2 từ / 7 ký tự. | Vitest: getCustomTextInfo trả wordCount 2, charCount 7, và wordCount bằng wordBoundaries.length của createStateFromCustomText. E2E: kiểm dòng đếm trong modal. Đọc code: modal không còn tự tách từ hay đếm trên văn bản gốc. |
| AC-06 | Văn bản chỉ gồm a-z và khoảng trắng cho kết quả như trước, và bài không có dấu cách thừa ở đầu, cuối hay giữa khi ký tự bị xoá. | Vitest: ' ab cd ' thành 'ab cd', '🐱 hi 🐱 ban 🐱' thành 'hi ban'; ca 'builds a classic state around the cleaned text' trong engine-setup.test.ts vẫn đạt với text 'ab cd'. |

## Vấn đề

`createStateFromCustomText` trong engine chỉ giữ a-z và khoảng trắng, xoá hẳn mọi ký tự khác. `CustomTextModal` lại gợi ý nhập "Con mèo ngồi trên mái nhà...", nên bé nhận bài "con mo ngi trn mi nh". Số và dấu câu cũng mất dù app đã có bài học cho các phím này. Modal chỉ kiểm độ dài văn bản gốc (từ 2 ký tự), nên nhập "123" vẫn bấm Bắt đầu được và ra ván rỗng, không gõ xong được. Số từ và số ký tự hiện trong modal cũng tính trên văn bản gốc, không khớp bài thật.

## Cách làm

0. Viết docs/plans/20261225-van-ban-tu-nhap-giu-noi-dung.md theo _template.md, trạng thái approved. Commit `test:` (mọi file test, kể cả sửa engine-setup.test.ts) trước commit `fix:`. Không thêm comment vào code.

1. Tạo packages/game-engine/src/custom-text.ts, thuần, không phụ thuộc DOM:
- `cleanCustomText(text: string): string`, theo đúng thứ tự: toLowerCase → normalize('NFD') → xoá /\p{M}/gu → đ thành d → đổi dấu câu kiểu soạn thảo sang phím thường (“ ” „ thành ", ‘ ’ thành ', – — thành -, … thành ...) → xoá ký tự ngoài tập cho phép → gộp /\s+/g thành một dấu cách → trim SAU CÙNG (hiện trim trước nên "🐱 hi" để lại dấu cách đầu).
- Tập cho phép là regex hằng: a-z, 0-9, khoảng trắng và ; ' / - = , . : " ? + @ ! *. Đây là các dấu trong LESSONS (cả chars lẫn drills). Không dựng tập từ LESSONS lúc nạp module; dùng test để giữ hai bên khớp nhau. Ký tự ngoài tập, ví dụ ( ) # %, bị xoá như hiện nay.
- `getCustomTextInfo(text: string): { text: string; wordCount: number; charCount: number; canStart: boolean }`: text là kết quả cleanCustomText; wordCount là 0 khi rỗng, ngược lại là số phần tử split(' '); charCount = text.length; canStart = text.length >= 2 (giữ ngưỡng 2 ký tự hiện có, nhưng tính trên bài đã làm sạch).
- Export cả hai từ src/index.ts.

2. engine.ts: createStateFromCustomText chỉ thay đoạn tính `cleaned` bằng cleanCustomText(text). Giữ nguyên các trường khác, gồm gameMode mà phiếu 4193c2de có thể đã đổi.

3. CustomTextModal.tsx: gọi getCustomTextInfo(text); hiển thị wordCount và charCount từ đó, disabled={!info.canStart}, handleStart kiểm canStart rồi gọi onStart(info.text). Không viết lại luật làm sạch ở web. Không cần sửa GameEngine.tsx, game-store.ts, words.ts hay i18n.

4. Test:
- custom-text.test.ts: các ca trong tiêu chí; test chống lệch: mọi ký tự ASCII không phải chữ cái trong chars và drills của LESSONS đều được cleanCustomText giữ nguyên; chạy hai lần cho cùng kết quả.
- engine-setup.test.ts: ca "lowercases, drops non-letters..." đang chốt hành vi 

## Cách kiểm thử

Trong typing-adventure/: `pnpm --filter @typing-adventure/game-engine exec vitest run custom-text engine-setup`, sau đó `pnpm test`, `pnpm typecheck`, `pnpm lint`, và `pnpm --filter @typing-adventure/web test:e2e custom-text.spec.ts`.
Kiểm tay: `pnpm dev`, mở trang chính, bấm nút văn bản tùy chỉnh. Nhập "Con mèo ngồi trên mái nhà..." và bắt đầu, bài phải là "con meo ngoi tren mai nha...". Nhập chỉ emoji thì nút bị khoá. Nhập "12+7=19" và gõ hết thì ván kết thúc bình thường.

## Rủi ro

- engine.ts, index.ts và engine-setup.test.ts cũng nằm trong các phiếu đang chạy (4193c2de, d1bcddb9, 3af7c674 và các phiếu thêm export). Chỉ sửa đúng đoạn làm sạch, không ghi đè gameMode mới của 4193c2de.
- Ca test cũ chốt việc xoá số và dấu câu phải đổi kỳ vọng; đây là đổi hành vi có chủ đích.
- Bài gõ là tiếng Việt không dấu, đúng theo phiếu. Gõ có dấu kiểu Telex thuộc phiếu 2712f854.
- Ký tự ngoài tập của LESSONS như ( ) # % vẫn bị xoá.
