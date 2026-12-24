# Plan: Màn giới thiệu bài học dùng lessonLabel

Trạng thái: approved
Lesson/PR: phiếu Hub `20261224-man-gioi-thieu-bai-hoc-tu-dat`

## Mục tiêu
- Tiêu đề màn giới thiệu trùng tên bài trong SideNav, ở cả vi và en (AC-01, AC-02, AC-03).
- `GameEngine.tsx` không còn tự đặt tên bài (AC-04); phần còn lại của màn giới thiệu giữ nguyên (AC-05).
- Không làm: dịch tên bốn bài chữ cái đầu, sửa `lesson-label.ts`, `SideNav.tsx`, `words.ts` hay i18n.

## File thay đổi
- `docs/plans/20261224-ten-bai-man-gioi-thieu.md`: plan này
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: bỏ prop `title` và import thừa
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`: tự tính tiêu đề bằng `lessonLabel`
- `typing-adventure/apps/web/src/components/game/__tests__/lesson-intro-title.test.tsx`: test AC-01 đến AC-05

## Interface chạm tới
`LessonIntro` bỏ prop `title`. `LessonIntroView` không đổi.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run lesson-intro-title ergonomics-ui lesson-label`: xanh hết.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.

## Lịch sử
- v1 2026-12-24 12:08: bản đầu.
