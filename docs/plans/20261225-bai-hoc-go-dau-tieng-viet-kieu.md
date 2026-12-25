# Bài học gõ dấu tiếng Việt kiểu Telex: từng dấu thanh, từng nguyên âm, rồi tới từ có dấu

## File thay đổi

- `docs/plans/20261224-bai-hoc-telex.md`
- `README.md`
- `typing-adventure/packages/game-engine/src/telex.ts`
- `typing-adventure/packages/game-engine/src/types.ts`
- `typing-adventure/packages/game-engine/src/words.ts`
- `typing-adventure/packages/game-engine/src/curriculum.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/telex.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/lessons-numbers.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/curriculum.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/lib/lesson-label.ts`
- `typing-adventure/apps/web/src/lib/ime-detect.ts`
- `typing-adventure/apps/web/src/lib/__tests__/ime-detect.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/telex-i18n.test.ts`
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/TelexPrompt.tsx`
- `typing-adventure/apps/web/src/components/game/ImeNotice.tsx`
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/telex-ui.test.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-lessons.test.tsx`
- `typing-adventure/apps/web/src/styles/game.css`
- `typing-adventure/apps/web/e2e/telex-lesson.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | TLX-01: `toTelexKeys` đổi đúng 7 chữ có dấu (â, ă, ê, ô, ơ, ư, đ) và 5 dấu thanh, phím dấu thanh ở cuối âm tiết: tiếng→tieengs, việt→vieetj, đường→dduwowngf, mèo→mefo sai và phải là meof. Đầu vào NFD cho kết quả như NFC; từ không dấu giữ nguyên. | Vitest `packages/game-engine/src/__tests__/telex.test.ts`: bảng ca cho từng chữ, từng dấu thanh, các từ nêu trên và đầu vào `normalize('NFD')`. |
| AC-02 | TLX-02: `LESSONS` có thêm 3 bài liền nhau ở cuối: `telex-letters`, `telex-tones`, `telex-words`; mọi bài có trước giữ nguyên thứ tự. Bài 1 phủ đủ 7 chữ và không có dấu thanh, bài 2 phủ đủ 5 dấu thanh, bài 3 mỗi từ có cả chữ có dấu (hoặc đ) và dấu thanh. Mỗi bài có ít nhất 12 từ và chỉ sinh phím a–z cùng dấu cách. | Vitest `telex.test.ts` kiểm nội dung 3 bài và `createInitialState('lesson', ...)`; `lessons-numbers.test.ts` vẫn xác nhận thứ tự các bài cũ. |
| AC-03 | TLX-03: Trong bài Telex, màn chơi hiện từ có dấu đang gõ cùng dãy phím của nó và đánh dấu phím kế tiếp; bàn phím ảo và hình tay sáng đúng phím đó. Gõ hết dãy phím và dấu cách thì chuyển sang từ sau. Bài thường không hiện khung này. | Vitest `telex-ui.test.tsx` render `TelexPrompt`, `Keyboard`, `HandGuide` với cùng một state; `telex.test.ts` kiểm `getTelexPrompt` ở đầu từ, giữa từ, tại dấu cách, hết bài và null ở bài thường. E2E `telex-lesson.spec.ts` gõ qua một từ. |
| AC-04 | TLX-04: Khi bộ gõ tắt, gõ đúng dãy phím từ đầu đến cuối thì hoàn thành bài với độ chính xác 100% và không hiện thông báo bộ gõ. | E2E `telex-lesson.spec.ts`: chọn bài Telex, gõ toàn bộ chuỗi trong `.word-display`, kiểm màn kết quả hiện 100% và thông báo không xuất hiện. |
| AC-05 | TLX-05: Trong bài Telex, khi ô nhập nhận chữ có dấu hoặc sự kiện composition thì hiện hướng dẫn tắt bộ gõ. Ký tự đó và các phím đến ngay sau không được tính là lỗi, không đổi vị trí gõ. Bấm nút xác nhận thì bài bắt đầu lại với 0 lỗi và gõ được tiếp. | Vitest `ime-detect.test.ts` cho `isImeInput` (â, đ, NFD, composition → true; a, dấu cách, ký tự đệm → false). E2E: `page.keyboard.insertText('â')` rồi gõ thêm phím, kiểm thông báo hiện và không có ký tự sai; bấm nút, gõ hết bài được 100%. |
| AC-06 | TLX-06: Tên 3 bài, hướng dẫn của bài và nội dung thông báo bộ gõ có đủ khoá trong `vi.ts` và `en.ts`, không rỗng, hai bản khác nhau. Màn giới thiệu bài 1 và 2 hiện danh sách quy tắc (ví dụ aa → â, as → á) và cả 3 bài nhắc tắt bộ gõ. | Vitest `telex-i18n.test.ts` so khoá và `lessonLabel` ở hai ngôn ngữ; `telex-ui.test.tsx` render `LessonIntro` cho 3 bài bằng vi và en. |
| AC-07 | TLX-07: Ở chế độ đọc từ, bài Telex đọc từ có dấu bằng giọng tiếng Việt và không đọc dãy phím bằng giọng Anh; máy không có giọng tiếng Việt thì không đọc. Bài thường vẫn đọc tiếng Anh như cũ. | E2E `telex-lesson.spec.ts` thay `speechSynthesis` bằng bản giả ghi lại utterance, đặt `soundMode: 'word'`: có giọng vi thì `lang` là `vi-VN` và `text` là từ có dấu; không có giọng vi thì không có utterance; bài thường có `en-US`. |

## Vấn đề

README chỉ mô tả bài học theo hàng phím và đọc từ tiếng Anh, không nhắc tới bài dạy gõ dấu. Telex là một trong các kiểu gõ tiếng Việt phổ biến nhất và có quy tắc riêng (f, s, r, x, j cho dấu thanh; aa, dd, uw cho chữ có dấu). Bé thuộc vị trí phím vẫn chưa gõ được từ tiếng Việt. Cần kiểm tra code trước khi làm vì README có thể chưa liệt kê đủ bài học.

## Cách làm

Hiện trạng: `LESSONS` có 12 bài (chữ, số, ký hiệu, numpad), chưa có bài gõ dấu. Phiếu 7a74aec6 đang sửa `words.ts`, `types.ts`, `index.ts`, i18n, `game.css`, `curriculum.ts` nên làm sau phiếu đó và đọc lại code sau khi nó merge.

Ý chính: `gameState.text` vẫn là dãy phím ASCII (`tieengs`), nên `processKeypress`, chấm điểm, bàn phím ảo và hình tay dùng lại nguyên vẹn. Từ có dấu chỉ là lớp hiển thị thêm.

0. Viết `docs/plans/20261224-bai-hoc-telex.md` theo `_template.md` (bảng requirement TLX-01..07, trạng thái approved). Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Engine, file mới `telex.ts` (pure, chỉ import type):
- `toTelexKeys(text)`: chuẩn hoá NFC và chữ thường, tách từng âm tiết theo dấu cách. Chữ: â=aa, ă=aw, ê=ee, ô=oo, ơ=ow, ư=uw, đ=dd. Dấu thanh: sắc s, huyền f, hỏi r, ngã x, nặng j; phím dấu thanh LUÔN đặt cuối âm tiết. Ví dụ: tiếng→tieengs, việt→vieetj, đường→dduwowngf (ươ gõ từng chữ `uwow`, không dùng lối tắt `uow`). Âm tiết không dấu giữ nguyên.
- `TELEX_LESSONS`: 3 bài liền nhau, id `telex-letters`, `telex-tones`, `telex-words`. Mỗi bài có `telexWords` (ít nhất 12 âm tiết đơn, chữ thường, không chứa dấu cách, từ quen với trẻ) và `drills = telexWords.map(toTelexKeys)`, nhờ vậy `generateLessonItems` không phải sửa. Bài 1 chỉ có chữ có dấu, không có dấu thanh, phủ đủ 7 chữ. Bài 2 chỉ có dấu thanh trên nguyên âm thường, phủ đủ 5 dấu. Bài 3 là từ kết hợp cả hai (tiếng, việt, trường, đường...). `chars` lần lượt là `aeoudw`, `sfrxj`, và a–z.
- `telexRules` cho bài 1 (aa→â ... dd→đ) và bài 2 (as→á, af→à, ar→ả, ax→ã, aj→ạ); bài 3 không có rules.

2. `types.ts`: `LessonDef` thêm `telexWords?: string[]` và `telexRules?: { keys: string; result: string }[]`. `words.ts`: nối `...TELEX_LESSONS` vào CUỐI `LESSONS` (không đổi chỉ số bài cũ), thêm `getTelexPrompt(state): { word, keys, typed } | null` cạnh `getLessonKeypad`. Hàm này chỉ trả kết quả khi `gameMode === 'lesson'`, bài ở `lessonIndex` có `telexWords

## Cách kiểm thử

Trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/game-engine exec vitest run telex lessons-numbers`
2. `pnpm --filter @typing-adventure/web exec vitest run telex ime-detect lesson-label lesson-intro-title`
3. `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi).
4. Nạp `../.wt-env` rồi `pnpm --filter @typing-adventure/web test:e2e telex-lesson`. Seed settings với `ageGroup: 'kid'`, `postureSeen: true`.
5. Kiểm tay nếu có máy phù hợp: `pnpm dev`, Menu → Bài học → Telex 1. Tắt bộ gõ, gõ hết bài. Bật Unikey hoặc Telex của macOS, gõ `aa`: hướng dẫn hiện, không có lỗi; tắt bộ gõ, bấm nút xác nhận và chơi tiếp.

## Rủi ro

- Trình duyệt không cho biết trực tiếp bộ gõ đang bật; chỉ nhận ra khi nó đổi chữ hoặc mở composition. Unikey, macOS và Windows phát sự kiện khác nhau, E2E chỉ giả lập được nên nên kiểm tay thêm.
- Bàn phím ảo trên điện thoại (như Gboard) dùng composition cả khi gõ tiếng Anh, nên bài Telex có thể báo nhầm. Dự án ưu tiên bàn phím vật lý; bé vẫn bấm được bàn phím trên màn hình.
- Unikey bắn nhiều ký tự liền nhau: phải chặn bằng ref đồng bộ, chỉ dựa vào state `panel` sẽ lọt phím và tính lỗi.
- Lỗi có sẵn: đang chọn bộ từ riêng rồi bấm Chơi lại ở chế độ Bài học thì game dùng bộ từ đó thay cho bài. Ngoài phạm vi; khi đó `getTelexPrompt` phải trả null, không hiện sai từ.
- Telex cho phép nhiều cách gõ (dấu thanh giữa từ, `uow`); bài chỉ nhận một cách và cần nói rõ trong hướng dẫn.
- WPM của bài Telex vẫn vào kỷ lục chung theo cấp độ như các bài học khác.
- Các phiếu a3736719 và 5f96e98d cũng sửa `GameEngine.tsx`, phiếu 106b5d55 cũng sửa i18n: cần rebase, giữ thay đổi nhỏ. `curriculum.ts`, `curriculum.test.ts` và `SideNav-lessons.test.tsx` chỉ sửa nếu phiếu 7a74aec6 đã tạo và cần khai báo bài mới.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/lib/__tests__/lesson-label.test.ts`, `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`
