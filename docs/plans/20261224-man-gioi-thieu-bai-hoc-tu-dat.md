# Màn giới thiệu bài học tự đặt tên thay vì dùng lessonLabel, bài Numpad Math hiện sai tên

## File thay đổi

- `docs/plans/20261224-ten-bai-man-gioi-thieu.md`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/lesson-intro-title.test.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Màn giới thiệu bài `numpad-math` hiện nhãn `lessonNumpadMath` (đã qua `plainLabel`) ở cả vi và en, không hiện nhãn `lessonAll`. | Unit test trong lesson-intro-title.test.tsx: render LessonIntro với index của `numpad-math`, so chữ trong h2#lesson-intro-title. |
| AC-02 | Màn giới thiệu bài `all` hiện nhãn `lessonAll` (đã qua `plainLabel`) ở cả vi và en. | Unit test trong lesson-intro-title.test.tsx: render LessonIntro với index của `all`, so chữ trong h2#lesson-intro-title. |
| AC-03 | Với mọi bài trong LESSONS và cả hai ngôn ngữ, tiêu đề giới thiệu trùng nhãn bài cùng vị trí trong SideNav. | Unit test render SideNav (gameMode lesson) và LessonIntro cho từng ngôn ngữ, so từng cặp nhãn; kiểm số nhãn lấy được bằng LESSONS.length. |
| AC-04 | GameEngine.tsx không còn tự đặt tên bài: không có `LESSONS.length - 1`, không truyền `title` cho LessonIntro, không còn import thừa `LESSONS` và `plainLabel`. | Đọc GameEngine.tsx và tìm các chuỗi trên; chạy `pnpm typecheck` và `pnpm lint` không có lỗi. |
| AC-05 | Phần còn lại của màn giới thiệu không đổi: phím mới, hình bàn tay, dòng ôn tập và nút bắt đầu. | Các test ER-05 trong ergonomics-ui.test.tsx vẫn qua mà không bị sửa. |

## Vấn đề

`GameEngine.tsx` coi bài cuối trong `LESSONS` là bài "tất cả" và gán nhãn `lessonAll`. Từ khi thêm bài số, ký hiệu và numpad, bài cuối là `numpad-math`, nên màn giới thiệu của nó hiện tên bài "tất cả". Các bài số/ký hiệu khác, và chính bài `all`, lại hiện tên tiếng Anh viết cứng dù đang dùng tiếng Việt. `lessonLabel` đã xử lý đúng theo `lesson.id` và được `SideNav`, `CelebrationModal` dùng.

## Cách làm

Lỗi có thật: GameEngine.tsx dòng 692-703 đặt tên theo `lessonIndex === LESSONS.length - 1`, trong khi bài cuối của LESSONS là `numpad-math` và bài `all` ở index 4.

Hướng làm: để `LessonIntro` tự tính tiêu đề bằng `lessonLabel`, nhờ vậy kiểm được bằng unit test mà không phải render cả GameEngine.

1. Viết plan `docs/plans/20261224-ten-bai-man-gioi-thieu.md` theo `_template.md`, trạng thái `approved`, liệt kê đúng các file của phiếu.
2. Commit `test:` trước: tạo `components/game/__tests__/lesson-intro-title.test.tsx` (vitest môi trường node, dùng `renderToStaticMarkup` như `ergonomics-ui.test.tsx`).
   - Render `<LessonIntro lang lessonIndex onStart />`, lấy chữ trong `h2#lesson-intro-title`, giải mã HTML entity.
   - So `numpad-math` với `plainLabel(t(lang,'lessonNumpadMath'))` và `all` với `plainLabel(t(lang,'lessonAll'))`; tìm index bằng `LESSONS.findIndex` theo id.
   - Lặp mọi bài và cả `vi`, `en`: render `SideNav` với `open`, `gameMode="lesson"`, lấy nhãn các radio trong nhóm có `aria-labelledby="nav-lesson-label"`, so với tiêu đề intro cùng index. Zustand khi render tĩnh dùng state khởi tạo, nên phải `vi.mock('@/stores/settings-store')` để đổi `lang`; mock cần đủ các trường SideNav đọc. Xem `ChoiceCards.tsx` để biết markup.
   - Thêm ca index ngoài phạm vi: hiện nhãn của `LESSONS[0]`.
3. Commit `fix:` sau, không sửa file test:
   - `LessonIntro.tsx`: bỏ prop `title` khỏi `LessonIntroProps`; import `LESSONS` và `lessonLabel` từ `@/lib/lesson-label`; truyền `title={lessonLabel(LESSONS[lessonIndex] ?? LESSONS[0], lang)}` vào `LessonIntroView`. Giữ nguyên `LessonIntroView` và prop `title` của nó vì test ER-05 đang dùng.
   - `GameEngine.tsx`: bỏ prop `title` ở chỗ gọi `LessonIntro`, xoá import `LESSONS` và `plainLabel` vì không còn chỗ dùng.

Không sửa `lesson-label.ts`, `SideNav.tsx`, `words.ts` hay i18n: các khoá đã đủ. Không thêm comment vào code.

## Cách kiểm thử

Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run lesson-intro-title ergonomics-ui lesson-label`
- `pnpm test`, `pnpm typecheck`, `pnpm lint` (chạy `pnpm --filter @typing-adventure/db db:generate` trước nếu chưa có Prisma client).

Kiểm tay nếu chạy được app: `pnpm dev`, mở Menu, chọn chế độ Bài học, lần lượt chọn bài "Tất cả", một bài số và bài Numpad Math, đóng menu rồi so tiêu đề màn giới thiệu với tên trong menu. Đổi sang English và làm lại.

## Rủi ro

Rủi ro thấp, chỉ đổi chữ hiển thị.
- Bốn bài chữ cái đầu (Home Row, Top Row, Bottom Row, Home + Top) vẫn là tiếng Anh ở cả hai ngôn ngữ, vì `lessonLabel` chưa có khoá i18n cho chúng và test NUM-05 đang giữ hành vi này. Dịch các tên đó nằm ngoài phiếu.
- Mock settings-store trong test phải đủ trường SideNav đọc, nếu thiếu thì render lỗi.
- Không trùng file với phiếu nào đang chạy.
