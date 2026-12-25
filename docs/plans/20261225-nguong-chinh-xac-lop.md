# Plan: Độ chính xác tối thiểu cho lớp

Trạng thái: approved
Lesson/PR: phiếu Hub, theo plan PTL `docs/plans/20261225-giao-vien-dat-do-chinh-xac-toi.md`

## Mục tiêu
- Giáo viên sở hữu lớp đặt độ chính xác tối thiểu 0–100 (mặc định 0 = tắt) ở trang chi tiết lớp.
- Chế độ bài học: màn giới thiệu báo mức cần đạt; chưa đạt thì màn kết quả mời gõ lại, sau 3 lần liên tiếp gợi ý bài dễ hơn.
- Không chặn menu, không đổi cách lưu kết quả, không làm ngưỡng WPM, không thêm role.

## File thay đổi
- `docs/plans/20261225-nguong-chinh-xac-lop.md`: plan này
- `docs/plans/20261225-giao-vien-dat-do-chinh-xac-toi.md`: plan của PTL
- `typing-adventure/packages/game-engine/src/accuracy-goal.ts`: luật xét đạt
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/accuracy-goal.test.ts`: AC-01, AC-07
- `typing-adventure/packages/db/prisma/schema.prisma`: `Classroom.minAccuracy`
- `typing-adventure/packages/db/prisma/migrations/20261225120000_classroom_min_accuracy/migration.sql`: thêm cột
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`: GET thêm trường, PATCH
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/__tests__/classroom-min-accuracy.test.ts`: AC-02, AC-03
- `typing-adventure/apps/web/src/app/api/users/me/accuracy-goal/route.ts`: ngưỡng của bé
- `typing-adventure/apps/web/src/app/api/users/me/accuracy-goal/__tests__/accuracy-goal-route.test.ts`: AC-03
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-min-accuracy.int.test.ts`: AC-02, AC-03
- `typing-adventure/apps/web/src/lib/api/classrooms.ts`: wrapper
- `typing-adventure/apps/web/src/lib/api/index.ts`: export
- `typing-adventure/apps/web/src/components/admin/MinAccuracyField.tsx`: ô nhập
- `typing-adventure/apps/web/src/components/admin/__tests__/MinAccuracyField.test.tsx`: AC-02
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`: gắn ô nhập
- `typing-adventure/apps/web/src/stores/accuracy-goal-store.ts`: ngưỡng và số lần chưa đạt, chỉ trong bộ nhớ
- `typing-adventure/apps/web/src/stores/__tests__/accuracy-goal-store.test.ts`: AC-07
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`: xoá khi đổi người dùng
- `typing-adventure/apps/web/src/hooks/useAccuracyGoal.ts`: tải ngưỡng
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: ghi kết quả bài học vào store
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`: AC-04
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`: AC-05, AC-07
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: nối các phần
- `typing-adventure/apps/web/src/components/game/__tests__/accuracy-goal-ui.test.tsx`: AC-04, AC-05, AC-07
- `typing-adventure/apps/web/src/styles/game.css`: khối báo chưa đạt
- `typing-adventure/packages/i18n/src/vi.ts`: câu chữ
- `typing-adventure/packages/i18n/src/en.ts`: câu chữ
- `typing-adventure/apps/web/e2e/accuracy-goal.spec.ts`: AC-05, AC-06, AC-07

## Interface chạm tới
- `@typing-adventure/game-engine`: `MIN_ACCURACY_DEFAULT`, `ACCURACY_MISS_LIMIT`, `meetsAccuracyGoal`, `resolveMinAccuracy`, `nextMissStreak`, `shouldSuggestEasier`, `easierLessonIndex`.
- `GET /api/admin/classrooms/[id]` trả thêm `minAccuracy`; mới: `PATCH /api/admin/classrooms/[id]`, `GET /api/users/me/accuracy-goal`.
- `LessonIntro`, `CelebrationModal`: prop mới đều tuỳ chọn.
- Env, dependency: không.

## Cách kiểm
- Từ `typing-adventure/`: `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm build`.
- `pnpm --filter @typing-adventure/web test:integration` với schema `wt_*`; `test:e2e accuracy-goal`.

## Lịch sử
- v1 2026-12-25 01:10: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 3 (`updateCla…`); phần còn lại (wrapper, ô nhập, store, hook, UI) suy ra từ Requirements và danh sách file.
- v2 2026-12-25 11:08: migration tạo `Classroom`, `ClassroomMember`, `Assignment` nếu chưa có rồi mới thêm cột. Ba bảng này chưa từng có trong lịch sử migration (chỉ có qua `db push`), nên câu ALTER đơn lẻ làm `prisma migrate deploy` hỏng trên DB dựng từ migration.
