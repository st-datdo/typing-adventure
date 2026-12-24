# Lộ trình bám sách Tin học lớp 3–4: thêm hàng phím số và bài gõ đoạn văn khoảng 50 từ

## File thay đổi

- `docs/plans/20261224-lo-trinh-tin-hoc-lop-3-4.md`
- `README.md`
- `typing-adventure/packages/game-engine/src/passages.ts`
- `typing-adventure/packages/game-engine/src/curriculum.ts`
- `typing-adventure/packages/game-engine/src/types.ts`
- `typing-adventure/packages/game-engine/src/words.ts`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/lesson-passages.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/curriculum.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/lessons-numbers.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/lib/lesson-label.ts`
- `typing-adventure/apps/web/src/lib/__tests__/lesson-label.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`
- `typing-adventure/apps/web/src/components/ui/ChoiceCards.tsx`
- `typing-adventure/apps/web/src/components/ui/__tests__/ChoiceCards.test.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-lessons.test.tsx`
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/lesson-intro-title.test.tsx`
- `typing-adventure/apps/web/src/styles/game.css`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Nhóm Lớp 4 có hai bài hàng phím số `numbers-mid` và `numbers-edge`, gộp lại phủ đủ các phím 0–9. Mỗi phím có chỉ dẫn ngón ở vùng bàn phím chính. Không có bài hàng số trùng lặp được thêm. | Vitest curriculum.test.ts: gộp chars của hai bài bằng đúng tập 0–9; với mỗi chữ số, getKeyGuide(ch) trả finger khác null và zone 'main'. |
| AC-02 | Bài `passage` có ít nhất 5 đoạn khác nhau. Mỗi đoạn dài 45–55 từ, chỉ gồm a-z, dấu cách đơn, dấu phẩy và dấu chấm, và có ít nhất một dấu phẩy và một dấu chấm. | Vitest lesson-passages.test.ts duyệt LESSON_PASSAGES: đếm từ bằng split(' '), khớp regex ký tự, kiểm không trùng. QC đọc các đoạn để xác nhận liền mạch và phù hợp trẻ em. |
| AC-03 | Chơi bài `passage` luôn ra nguyên một đoạn trong danh sách, không phụ thuộc cài đặt số từ và bộ từ đang chọn. Các bài khác vẫn theo số từ và bộ từ như trước, index 0–11 của LESSONS không đổi. | Vitest lesson-passages.test.ts: createInitialState('lesson','easy',n,12) với n = 3 và 30, có và không có customWords, text luôn thuộc LESSON_PASSAGES; generateLessonItems với rand inject chọn đúng đoạn đầu và đoạn cuối; bài 0 có customWords vẫn lấy từ customWords. lessons-numbers.test.ts xanh. |
| AC-04 | Màn chọn bài hiện tiêu đề nhóm "Lớp 3", "Lớp 4" và "Luyện thêm" (en: Grade 3, Grade 4, Extra practice). Đủ 13 bài, mỗi bài xuất hiện đúng một lần, trong đúng nhóm và kèm một câu mục tiêu không rỗng ở cả hai ngôn ngữ. | Vitest curriculum.test.ts kiểm mỗi bài thuộc đúng một nhóm; SideNav-lessons.test.tsx render vi và en, kiểm thứ tự tiêu đề, bài và câu mục tiêu; lesson-label.test.ts kiểm key có ở cả hai dict. |
| AC-05 | Bộ chọn bài vẫn là một radiogroup với đúng một radio được chọn và một điểm dừng Tab. Tên truy cập của radio là tên bài, câu mục tiêu là mô tả. ChoiceCards không truyền hint/group thì render như cũ. | ChoiceCards.test.tsx: kiểm aria-labelledby, aria-describedby, tabindex và số radio aria-checked=true; các case cũ vẫn xanh. Nếu chạy được e2e: kr-sidenav.spec.ts xanh, gồm case thẻ tối thiểu 44x44 ở 375px. |
| AC-06 | Kết quả bài đoạn văn hiện độ chính xác, WPM và số sao cho mọi nhóm tuổi, kể cả 6–8 tuổi. Với bài khác, nhóm 6–8 tuổi vẫn không thấy WPM. | CelebrationModal.test.tsx: ageGroup 'kid' với lessonIndex của bài passage thì có WPM, phần trăm chính xác và sao; ageGroup 'kid' với lessonIndex 0 thì không có WPM. |
| AC-07 | Gõ xong một đoạn văn thì lịch sử có thêm một mục với WPM, độ chính xác, số sao và số từ (45–55) đúng bằng kết quả do engine tính. | record-finished-game.test.ts: gõ hết một đoạn bằng processKeypress, gọi calculateResult rồi recordFinishedGame, so mục history[0] với kết quả. |

## Vấn đề

Tài liệu chương trình lớp 4 yêu cầu học sinh biết vị trí đặt ngón khi gõ hàng số và gõ đúng cách một đoạn văn ngắn khoảng 50 từ; lớp 3 học hàng cơ sở, hàng trên và hàng dưới. Năm bài trong README chỉ phủ các hàng chữ, còn số lượng từ tuỳ chỉnh tối đa là 30. Cần đối chiếu với danh sách bài thực tế trong code trước khi làm.

## Cách làm

KHÔNG tạo thêm bài hàng số: dùng lại `numbers-mid` và `numbers-edge`, chỉ thêm test khoá hành vi. Viết docs/plans/20261224-lo-trinh-tin-hoc-lop-3-4.md theo _template.md, trạng thái approved, trước khi sửa code. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Engine, dữ liệu đoạn văn: tạo `passages.ts` export `LESSON_PASSAGES: string[]` gồm ít nhất 5 đoạn tiếng Anh đơn giản, mỗi đoạn là một câu chuyện nhỏ liền mạch (trường lớp, thú cưng, gia đình, thiên nhiên...). Mỗi đoạn 45–55 từ khi tách bằng một dấu cách, chỉ gồm a-z, dấu cách, dấu phẩy và dấu chấm. Viết thường toàn bộ để gõ được cả bằng bàn phím ảo. Không dùng tiếng Việt có dấu vì bộ gõ IME và getKeyGuide chưa hỗ trợ. Không chép từ nguồn có bản quyền.

2. Engine, bài mới: thêm `passages?: string[]` vào `LessonDef`. Thêm vào CUỐI `LESSONS` (index 12, giữ nguyên index 0–11) bài `{ id: 'passage', name: 'Short Passage', chars: 'abcdefghijklmnopqrstuvwxyz,.', passages: LESSON_PASSAGES }`. Trong `generateLessonItems`, nhánh `passages` đứng đầu: chọn một đoạn bằng `pickIndex(rand, ...)` và trả về `split(' ')`, bỏ qua `count`.

3. Engine, `createInitialState`: bài có `passages` phải được ưu tiên hơn `customWords`. Lý do: `handlePlayAgain` và `handleWordPackChange` trong GameEngine.tsx truyền bộ từ đang chọn, nếu không sửa thì bấm Chơi lại sẽ mất đoạn văn. Các bài khác giữ hành vi cũ. Không sửa GameEngine.tsx.

4. Engine, lộ trình: tạo `curriculum.ts` export type `LessonGroupId = 'grade3' | 'grade4' | 'extra'` và hàm `getLessonGroups()` trả về `{ id, lessons: { index, lesson }[] }[]`, index là vị trí trong LESSONS. grade3: home, top, bottom, home-top, all. grade4: numbers-mid, numbers-edge, passage. extra: symbols-basic, symbols-shift, numbers-real, numpad-digits, numpad-math. Mỗi bài thuộc đúng một nhóm. Export qua index.ts.

5. i18n (vi và en): tên bài `lessonPassage`; tên nhóm `lessonGroupGrade3` ('Lớp 3' / 'Grade 3'), `lessonGroupGrade4` ('Lớp 4' / 'Grade 4'), `lesso

## Cách kiểm thử

Từ typing-adventure/: chạy `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). Chạy riêng: `pnpm --filter @typing-adventure/game-engine exec vitest run lesson-passages curriculum lessons-numbers` và `pnpm --filter @typing-adventure/web exec vitest run SideNav-lessons ChoiceCards CelebrationModal lesson-label lesson-intro-title record-finished-game`. Kiểm tay với `pnpm dev`: chọn tuổi 6–8, mở Menu, chọn Bài học, thấy các nhóm Lớp 3, Lớp 4, Luyện thêm và câu mục tiêu; chọn bài đoạn văn, gõ hết, xem kết quả có WPM, độ chính xác, sao; mở Lịch sử thấy lượt vừa chơi. Bấm Chơi lại khi đang chọn một bộ từ vẫn ra đoạn văn. Xem ở 375px và cả 3 theme để chắc câu mục tiêu không tràn và đọc rõ.

## Rủi ro

- Trùng file với phiếu đang chạy: 5f96e98d sửa words.ts và index.ts nên làm sau phiếu đó; fe6c50fb cũng sửa index.ts, nếu xung đột thì giữ cả hai phần export.
- Thứ tự bài hiển thị khác thứ tự LESSONS: phải truyền index gốc, không dùng vị trí hiển thị, nếu không sẽ mở nhầm bài.
- Đoạn văn là tiếng Anh viết thường, chưa luyện chữ hoa và tiếng Việt có dấu như ở lớp; đây là giới hạn cố ý của phiếu này.
- Đổi độ khó, hoặc bấm "Thử mức..." ở màn kết quả, vẫn đưa về bài đầu tiên. Đây là hành vi sẵn có trong GameEngine.tsx, file đang có phiếu khác sửa, nên để ngoài phạm vi.
- Lịch sử chưa ghi tên bài, chỉ có số liệu như các chế độ khác.
- Đoạn khoảng 50 từ chiếm nhiều dòng, trên màn nhỏ bàn phím ảo có thể bị đẩy xuống; chế độ đua tốc độ hiện đã hiển thị văn bản dài hơn nên chấp nhận được.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`
- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/components/games/MeteorGame.tsx`, `typing-adventure/apps/web/src/components/games/__tests__/meteor-key-groups.test.ts`
