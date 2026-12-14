# Plan: Bài học hàng số, ký hiệu và bàn phím số (numpad)

Trạng thái: approved
Lesson/PR: hub-task eafd0cfb · BACKLOG: không

## Mục tiêu
- Thêm 7 bài học mới vào cuối `LESSONS` (chỉ số 0–4 giữ nguyên): hàng số 3–8, hàng số 1 2 9 0, ký hiệu không Shift, ký hiệu có Shift, số trong đời sống (số điện thoại, phép tính `12+7=19`, ngày `25/12/2026`, giờ `7:30`), numpad chữ số, numpad phép tính. Nội dung bài chỉ dùng ký tự của bài. Hiện tại `generateLessonWords` lấy từ thường thay vào khi không có từ nào khớp, nên bài số sẽ ra chữ.
- Hướng dẫn ngón cho ký tự cần Shift: tô phím gốc và phím Shift ở tay đối diện trên bàn phím ảo, và trên hình tay SVG bật cả ngón gốc lẫn ngón út tay kia. Bài numpad dùng bản đồ ngón tay phải: trỏ giữ 4, phím 0 do ngón cái bấm, và chỉ ngón cái phải sáng.
- Bàn phím ảo đã có sẵn hàng số. Mình thêm khối numpad: tự hiện ở bài numpad, các bài khác có nút bật/tắt (chỉ giữ trong component, không lưu DB).
- Cố ý không làm: lưu tuỳ chọn numpad vào settings/DB, phím Enter làm dấu ngăn trong bài numpad, dịch tên 4 bài chữ cũ, bố cục bàn phím không phải US.

## Requirements
| ID | EARS | Test |
|---|---|---|
| NUM-01 | WHEN `LESSONS` được đọc THE SYSTEM SHALL giữ nguyên 5 bài cũ (name, chars) ở chỉ số 0–4 và thêm đúng 7 bài theo thứ tự id `numbers-mid`(`345678`), `numbers-edge`(`1290`), `symbols-basic`, `symbols-shift`, `numbers-real`, `numpad-digits`, `numpad-math`; hai bài numpad có `keypad: 'numpad'` | `packages/game-engine/src/__tests__/lessons-numbers.test.ts` |
| NUM-02 | WHEN `createInitialState('lesson', …, wordCount, i)` chạy với i = 5..11 THE SYSTEM SHALL sinh đúng `wordCount` mục; mỗi mục chứa ít nhất 1 ký tự của `lesson.chars` và mọi ký tự không phải chữ a–z đều thuộc `lesson.chars`. Bài có `drills` lấy mục từ danh sách đó bằng `rand` inject (`generateLessonItems(lesson, n, () => 0)` trả về toàn `drills[0]`), và `numbers-real.drills` chứa `12+7=19`, một số điện thoại dạng `0912-345-678`, một ngày `dd/mm/yyyy` | `packages/game-engine/src/__tests__/lessons-numbers.test.ts` |
| NUM-03 | WHEN `getKeyGuide(ch)` nhận ký tự cần Shift THE SYSTEM SHALL trả `{ key: phím gốc, finger: ngón của phím gốc, shiftKey: Shift tay đối diện, zone: 'main' }`, vd `'@'` → `2`/`left-ring`/`ShiftRight`, `':'` → `;`/`right-pinky`/`ShiftLeft`, `'?'` → `/`/`right-pinky`/`ShiftLeft`, `'A'` → `a`/`left-pinky`/`ShiftRight`; ký tự không Shift (`'5'`, `';'`) có `shiftKey: null`; ký tự ngoài layout (`'é'`) → `null` | `packages/game-engine/src/__tests__/key-guide.test.ts` |
| NUM-04 | WHERE keypad là `'numpad'` THE SYSTEM SHALL map `NumLock 7 4 1` → `right-index`, `/ 8 5 2` → `right-middle`, `* 9 6 3 .` → `right-ring`, `- + Enter` → `right-pinky`, `0` → `thumb`, với `zone: 'numpad'`, `shiftKey: null`; cùng `'4'` ở keypad `'main'` vẫn là `left-index`; `NUMPAD_ROWS` liệt kê đủ 17 phím đó (gồm NumLock) | `packages/game-engine/src/__tests__/key-guide.test.ts` |
| NUM-05 | WHEN bộ chọn bài hoặc màn kết quả hiện một bài mới THE SYSTEM SHALL lấy tên từ key i18n riêng (vi khác en, không rỗng, cả 2 dict đều có key); bài cũ 0–3 vẫn hiện `lesson.name`, bài 4 vẫn hiện `lessonAll` đã bỏ emoji | `apps/web/src/lib/__tests__/lesson-label.test.ts` |
| NUM-06 | WHILE ký tự kế tiếp cần Shift THE virtual keyboard SHALL gắn `key--highlight` cho cả phím gốc và phím Shift đối diện (`'@'` → `data-key="2"` và `data-key="shiftright"`); WHILE đang ở bài numpad nó render khối numpad (`data-key="numpad-…"`) và tô phím numpad thay vì phím hàng số; ở bài 0 thì không có khối numpad nhưng có nút bật/tắt `aria-pressed="false"` | `apps/web/src/components/game/__tests__/Keyboard.test.tsx` |
| NUM-07 | WHEN hình tay hiện ký tự cần Shift THE SYSTEM SHALL bật cả ngón gốc và ngón út tay đối diện (`'@'` → `finger-left-ring` + `finger-right-pinky`), nhãn gồm tên ngón gốc và chuỗi `fingerShiftHint` có tên ngón út kia; WHERE keypad `'numpad'` và ký tự `'0'` chỉ `finger-thumb-right` sáng | `apps/web/src/components/game/__tests__/HandGuide.test.tsx` |

## Ngoài phạm vi
- Lưu tuỳ chọn hiện numpad vào settings store/Prisma. Nút bật/tắt chỉ là state cục bộ của `Keyboard`, mặc định bật ở bài numpad.
- Gõ `Enter` trong bài numpad: hidden input không phát `\n`, nên mục được ngăn bằng dấu cách.
- Dịch tên 4 bài chữ cũ (`Home Row`…), icon riêng cho bài mới (dùng icon `book` mặc định), bố cục bàn phím không phải US, bảng xếp hạng riêng theo bài.
- Tách ký hiệu thành 4 bài như TypeTastic: ở đây gộp lại còn 2 bài (không Shift / có Shift).

## Hành vi không đổi
- `KEYBOARD_ROWS`, `KEY_FINGER_MAP`, `getFingerForKey` giữ nguyên. Test hồi quy: `packages/game-engine/src/__tests__/keyboard.test.ts`.
- Bài 0–4 vẫn sinh từ bằng `generateLessonWords`, cách cũ. Test hồi quy: `packages/game-engine/src/__tests__/words.test.ts`, `engine.test.ts`.
- Chấm điểm/sao/combo dùng lại `scoring.ts`. Test hồi quy: `scoring.test.ts`.
- Hình tay: `f`/`j`/space như cũ (space bật cả 2 ngón cái). Test hồi quy: `apps/web/src/components/game/__tests__/HandGuide.test.tsx` (HF-02).
- Màn kết quả bài học vẫn có nhãn "Bài" (KR-10). Test: `CelebrationModal.test.tsx`.

## File thay đổi
- `packages/game-engine/src/__tests__/lessons-numbers.test.ts`: test mới cho NUM-01, NUM-02.
- `packages/game-engine/src/__tests__/key-guide.test.ts`: test mới cho NUM-03, NUM-04 (nạp bằng `vi.resetModules()` + `await import('../keyboard')`).
- `apps/web/src/lib/__tests__/lesson-label.test.ts`: test mới cho NUM-05.
- `apps/web/src/components/game/__tests__/Keyboard.test.tsx`: test mới cho NUM-06 (`renderToStaticMarkup`).
- `apps/web/src/components/game/__tests__/HandGuide.test.tsx`: thêm case NUM-07.
- `packages/game-engine/src/types.ts`: `LessonDef` thêm `id`, `keypad?: 'numpad'`, `drills?: string[]`; thêm type `Keypad`, `KeyGuide`.
- `packages/game-engine/src/keyboard.ts`: `NUMPAD_ROWS`, bảng Shift→phím gốc, `getKeyGuide(ch, keypad = 'main')`.
- `packages/game-engine/src/words.ts`: thêm `id` cho bài cũ, 7 bài mới kèm drills, `generateLessonItems(lesson, count, rand = Math.random)`, `getLessonKeypad(gameMode, lessonIndex)`.
- `packages/game-engine/src/engine.ts`: nhánh `lesson` gọi `generateLessonItems`.
- `packages/game-engine/src/index.ts`: export API/type mới.
- `packages/i18n/src/vi.ts`: 7 tên bài, `fingerShiftHint`, `numpadToggle`.
- `packages/i18n/src/en.ts`: cùng các key đó.
- `apps/web/src/lib/lesson-label.ts`: `lessonLabel(lesson, lang)`.
- `apps/web/src/components/layout/SideNav.tsx`: nhãn bài dùng `lessonLabel`.
- `apps/web/src/components/game/CelebrationModal.tsx`: tên bài dùng `lessonLabel`.
- `apps/web/src/components/game/Keyboard.tsx`: tô phím theo `getKeyGuide` (phím gốc + Shift), khối numpad, nút bật/tắt.
- `apps/web/src/components/game/HandGuide.tsx`: `HandGuideView` nhận `keypad`, bật ngón Shift, nhãn Shift, numpad `0` → ngón cái phải.
- `apps/web/src/styles/game.css`: style khối numpad, nút bật/tắt, bố cục bàn phím + numpad.

## Interface chạm tới
- Engine export mới: `NUMPAD_ROWS`, `getKeyGuide(ch: string, keypad?: Keypad): KeyGuide | null`, `generateLessonItems(lesson: LessonDef, count: number, rand?: () => number): string[]`, `getLessonKeypad(gameMode: GameMode, lessonIndex: number): Keypad`; type `Keypad = 'main' | 'numpad'`, `KeyGuide = { key; finger; shiftKey: 'ShiftLeft' | 'ShiftRight' | null; zone: Keypad }`.
- `LessonDef` thêm field bắt buộc `id: string` và field tuỳ chọn `keypad`, `drills` (đổi type public, nên chạy `pnpm typecheck` cả web).
- `HandGuideView` thêm prop tuỳ chọn `keypad?: Keypad`. Props của `Keyboard` giữ nguyên (keypad lấy từ `gameState`).
- i18n key mới: `lessonNumbersMid`, `lessonNumbersEdge`, `lessonSymbolsBasic`, `lessonSymbolsShift`, `lessonNumbersReal`, `lessonNumpadDigits`, `lessonNumpadMath`, `fingerShiftHint`, `numpadToggle`.
- Không có route, env hay dependency mới. API `sessions` đã nhận `lessonIndex` int bất kỳ nên không phải sửa.

## Cách kiểm
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run key-guide lessons-numbers` và `pnpm --filter @typing-adventure/web exec vitest run Keyboard HandGuide lesson-label`, mong đợi đỏ: thiếu export (`getKeyGuide`/`generateLessonItems`/`lessonLabel` undefined, module `lesson-label` không tồn tại), `LESSONS.length` là 5 chứ không phải 12, thiếu class/data-key. Các test HF-02 cũ vẫn xanh.
- Vai implementer: `pnpm test` xanh hết, `pnpm typecheck` 0 lỗi, `pnpm lint` 0 lỗi.
- Tay (tuỳ chọn): `pnpm dev`, chọn chế độ Bài học → "Số trong đời sống": gõ `12+7=19`, phím `+` sáng `=` và `ShiftLeft`; bài "Numpad" hiện khối numpad, phím `0` sáng ngón cái phải.

## Lịch sử
- v1 2026-12-11 15:31: bản đầu.
- 11/12/2026: duyệt
- 14/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`, `typing-adventure/apps/web/src/components/game/HandGuide.tsx`, `typing-adventure/apps/web/src/components/game/Keyboard.tsx`, `typing-adventure/apps/web/src/components/layout/SideNav.tsx`, `typing-adventure/packages/game-engine/src/index.ts`, `typing-adventure/packages/i18n/src/en.ts`, `typing-adventure/packages/i18n/src/vi.ts`
- 14/12/2026: chấp nhận thêm `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`
