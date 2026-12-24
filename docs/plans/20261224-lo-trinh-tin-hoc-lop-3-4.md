# Plan: Lộ trình bám sách Tin học lớp 3–4

Trạng thái: approved
Lesson/PR: phiếu Hub, theo plan PTL `docs/plans/20261225-lo-trinh-bam-sach-tin-hoc-lop.md`

## Mục tiêu
- Màn chọn bài chia nhóm Lớp 3, Lớp 4, Luyện thêm; mỗi bài có một câu mục tiêu.
- Có bài gõ đoạn văn 45–55 từ (tiếng Anh, viết thường); kết quả hiện WPM, độ chính xác và sao cho mọi nhóm tuổi.
- Không thêm bài hàng số mới: `numbers-mid` và `numbers-edge` đã phủ 0–9, chỉ khoá bằng test. Không làm chữ hoa, tiếng Việt có dấu, không sửa `GameEngine.tsx`.

## File thay đổi
- `docs/plans/20261224-lo-trinh-tin-hoc-lop-3-4.md`: plan này
- `docs/plans/20261225-lo-trinh-bam-sach-tin-hoc-lop.md`: plan của PTL
- `README.md`: mô tả danh sách bài đúng thực tế
- `typing-adventure/packages/game-engine/src/passages.ts`: dữ liệu đoạn văn
- `typing-adventure/packages/game-engine/src/curriculum.ts`: nhóm bài theo lớp
- `typing-adventure/packages/game-engine/src/types.ts`: `LessonDef.passages`
- `typing-adventure/packages/game-engine/src/words.ts`: bài `passage` ở index 12
- `typing-adventure/packages/game-engine/src/engine.ts`: đoạn văn ưu tiên hơn bộ từ
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/lesson-passages.test.ts`: AC-02, AC-03
- `typing-adventure/packages/game-engine/src/__tests__/curriculum.test.ts`: AC-01, AC-04
- `typing-adventure/packages/game-engine/src/__tests__/lessons-numbers.test.ts`: danh sách bài có 13 mục
- `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`: đang khoá cứng 12 bài, đổi thành 13 (thêm so với plan PTL)
- `typing-adventure/packages/i18n/src/vi.ts`: tên bài, tên nhóm, mục tiêu
- `typing-adventure/packages/i18n/src/en.ts`: như trên
- `typing-adventure/apps/web/src/lib/lesson-label.ts`: nhãn bài, nhóm, mục tiêu
- `typing-adventure/apps/web/src/lib/__tests__/lesson-label.test.ts`: AC-04
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`: AC-07
- `typing-adventure/apps/web/src/components/ui/ChoiceCards.tsx`: `hint`, `group` tuỳ chọn
- `typing-adventure/apps/web/src/components/ui/__tests__/ChoiceCards.test.tsx`: AC-05
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: hiện nhóm và mục tiêu
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-lessons.test.tsx`: AC-04, AC-05
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`: AC-06
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`: AC-06
- `typing-adventure/apps/web/src/components/game/__tests__/lesson-intro-title.test.tsx`: so nhãn theo thứ tự nhóm
- `typing-adventure/apps/web/src/styles/game.css`: tiêu đề nhóm và câu mục tiêu
- `typing-adventure/apps/web/src/components/games/MeteorGame.tsx`: lấy nhóm phím theo id bài
- `typing-adventure/apps/web/src/components/games/__tests__/meteor-key-groups.test.ts`: khoá nhóm phím

## Interface chạm tới
- `@typing-adventure/game-engine`: thêm `LESSON_PASSAGES`, `getLessonGroups()`, type `LessonGroupId`, `LessonGroup`; `LessonDef.passages?: string[]`.
- `lesson-label.ts`: thêm `lessonGoal()`, `lessonGroupLabel()`. `ChoiceOption`: thêm `hint?`, `group?`.
- Route HTTP, env, dependency: không.

## Cách kiểm
- Từ `typing-adventure/`: `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm build`.

## Lịch sử
- v1 2026-12-25 00:13: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 5; phần còn lại (key mục tiêu, ChoiceCards, SideNav, CelebrationModal, CSS, README) suy ra từ Requirements và danh sách file.
- v2 2026-12-25 00:52: theo review PR, thêm `MeteorGame.tsx` và test: nhóm "Tất cả" lấy bài cuối của `LESSONS` nên bị đổi khi thêm bài `passage`; chuyển sang tìm theo id.
