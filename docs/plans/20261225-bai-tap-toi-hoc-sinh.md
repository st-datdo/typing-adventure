# Plan: Bài tập giáo viên giao tới được học sinh

Trạng thái: approved
Lesson/PR: phiếu Hub, theo plan PTL `docs/plans/20261225-bai-tap-giao-vien-giao-khong-t.md`

## Mục tiêu
- Học sinh đã đăng nhập thấy bài được giao trong menu chơi, bấm vào là mở đúng chế độ, mức độ và bài học.
- Giáo viên chỉ giao được bốn chế độ có thật; bài Lesson lưu kèm chỉ số bài học.
- Không làm: theo dõi hoàn thành, sửa hoặc xoá bài tập, hiện bài tập ở LittleMode.

## File thay đổi
- `docs/plans/20261225-bai-tap-toi-hoc-sinh.md`: plan này
- `docs/plans/20261225-bai-tap-giao-vien-giao-khong-t.md`: plan của PTL
- `typing-adventure/packages/game-engine/src/assignment.ts`: chế độ giao được, kiểm chỉ số bài học
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/assignment.test.ts`: AC-02
- `typing-adventure/packages/db/prisma/schema.prisma`: `Assignment.lessonIndex`
- `typing-adventure/packages/db/prisma/migrations/20261225140000_assignment_lesson_index/migration.sql`: AC-03
- `typing-adventure/packages/i18n/src/vi.ts`: câu chữ
- `typing-adventure/packages/i18n/src/en.ts`: câu chữ
- `typing-adventure/apps/web/src/lib/assignment-schema.ts`: Zod schema cho POST
- `typing-adventure/apps/web/src/lib/assignment-deadline.ts`: quá hạn, định dạng hạn
- `typing-adventure/apps/web/src/lib/__tests__/assignment-deadline.test.ts`: AC-05
- `typing-adventure/apps/web/src/lib/api/assignments.ts`: wrapper
- `typing-adventure/apps/web/src/lib/api/index.ts`: export
- `typing-adventure/apps/web/src/app/api/assignments/route.ts`: AC-01
- `typing-adventure/apps/web/src/app/api/assignments/__tests__/assignments-route.test.ts`: AC-01
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/assignments/route.ts`: AC-02
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/assignments/__tests__/assignment-create.test.ts`: AC-02
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`: GET trả thêm `lessonIndex`
- `typing-adventure/apps/web/src/app/api/__tests__/assignments.int.test.ts`: AC-01, AC-03
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`: dùng form mới, bảng hiện tên bài học
- `typing-adventure/apps/web/src/components/admin/AssignmentForm.tsx`: AC-04
- `typing-adventure/apps/web/src/components/admin/__tests__/AssignmentForm.test.tsx`: AC-04
- `typing-adventure/apps/web/src/components/layout/AssignmentField.tsx`: AC-05, AC-06
- `typing-adventure/apps/web/src/components/layout/__tests__/AssignmentField.test.tsx`: AC-05, AC-06, AC-07
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: tải và hiện bài tập
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: mở ván từ bài tập
- `typing-adventure/apps/web/src/styles/ui.css`: danh sách bài tập
- `typing-adventure/apps/web/e2e/assignments.spec.ts`: AC-04, AC-05, AC-06

## Interface chạm tới
- `@typing-adventure/game-engine`: `ASSIGNMENT_MODES`, `AssignmentMode`, `isAssignmentMode`, `isLessonIndex`.
- Mới: `GET /api/assignments?page&limit`. `POST /api/admin/classrooms/[id]/assignments` đổi `gameMode`, thêm `lessonIndex`.
- `SideNav`: hai prop tuỳ chọn `userId`, `onStartAssignment`.
- DB: cột `Assignment.lessonIndex`. Env, dependency: không.

## Cách kiểm
- Từ `typing-adventure/`: `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm build`.
- `pnpm --filter @typing-adventure/web test:integration` với schema `wt_*`; `test:e2e assignments.spec.ts kr-sidenav.spec.ts`.

## Lịch sử
- v1 2026-12-25 14:39: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 4 ("Chỉ select"); phần còn lại (trường trả về, wrapper, hạn nộp, form, menu, mở ván) suy ra từ Requirements và danh sách file.
