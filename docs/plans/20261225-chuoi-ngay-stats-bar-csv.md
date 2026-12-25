# Plan: Thanh chỉ số và CSV của lớp dùng currentDayStreak

Trạng thái: approved
Lesson/PR: plan PTL `docs/plans/20261225-thanh-chi-so-va-file-csv-cua-l.md`

## Mục tiêu
- StatsBar và cột Day Streak trong CSV của lớp báo 0 khi bé đã nghỉ quá một ngày theo giờ Việt Nam, khớp với HistoryPanel.
- Cột Last Played trong CSV ghi ngày theo giờ Việt Nam.
- Không làm: sửa game-engine, ghi lại DB hay localStorage, cột Last Active ở trang chi tiết lớp.

## File thay đổi
- `docs/plans/20261225-chuoi-ngay-stats-bar-csv.md`: plan này
- `docs/plans/20261225-thanh-chi-so-va-file-csv-cua-l.md`: plan của PTL
- `typing-adventure/apps/web/src/components/game/StatsBar.tsx`: thẻ Streak dùng `currentDayStreak`
- `typing-adventure/apps/web/src/components/game/__tests__/StatsBar-day-streak.test.tsx`: test AC-01, AC-02
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/export/route.ts`: Day Streak và Last Played theo engine
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/export/__tests__/classroom-export.test.ts`: test AC-03, AC-04, AC-05

## Interface chạm tới
Không đổi route, tiêu đề hay thứ tự cột CSV; chỉ đổi giá trị Day Streak và Last Played.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run StatsBar-day-streak classroom-export game-chrome HistoryPanel`: đỏ trước khi sửa code, xanh sau khi sửa.
- `TZ=UTC pnpm test` và `TZ=Asia/Ho_Chi_Minh pnpm test`: đều qua.
- `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.

## Lịch sử
- v1 2026-12-25 03:57: bản đầu.
