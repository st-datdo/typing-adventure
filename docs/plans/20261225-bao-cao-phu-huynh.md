# Plan: Báo cáo tiến bộ một trang cho phụ huynh

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `docs/plans/20261225-bao-cao-tien-bo-mot-trang-cho.md`

## Mục tiêu
- Trang `/report` tóm tắt 7 hoặc 30 ngày: số ván, ngày luyện, WPM và độ chính xác trung bình, so với kỳ liền trước.
- In hoặc lưu PDF thành đúng một trang A4 dọc; giấy khen vẫn in A4 ngang như cũ.
- Chỉ chính mình, phụ huynh của bé và giáo viên dạy lớp của bé xem được.
- Không làm: gửi email, dependency hay migration mới, tính chế độ bé nhỏ và mini game.

## File thay đổi
- `docs/plans/20261225-bao-cao-tien-bo-mot-trang-cho.md`: plan của PTL
- `docs/plans/20261225-bao-cao-phu-huynh.md`: plan này
- `typing-adventure/.gitignore`: bỏ chặn thư mục `api/reports`
- `typing-adventure/packages/game-engine/src/progress-report.ts`: luật kỳ và số liệu
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/progress-report.test.ts`: test engine
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: khoá `report*`
- `typing-adventure/apps/web/src/lib/progress-report-query.ts`: gom ván theo ngày Việt Nam trong SQL
- `typing-adventure/apps/web/src/lib/report-access.ts`: quyền xem
- `typing-adventure/apps/web/src/lib/api/reports.ts`, `typing-adventure/apps/web/src/lib/api/index.ts`: wrapper client
- `typing-adventure/apps/web/src/app/api/reports/progress/route.ts`: API
- `typing-adventure/apps/web/src/app/api/reports/progress/__tests__/progress-report-route.test.ts`: test route
- `typing-adventure/apps/web/src/app/api/__tests__/progress-report.int.test.ts`: test tích hợp
- `typing-adventure/apps/web/src/app/report/page.tsx`: trang
- `typing-adventure/apps/web/src/components/report/ProgressReport.tsx`: giao diện
- `typing-adventure/apps/web/src/components/report/__tests__/ProgressReport.test.tsx`: test giao diện
- `typing-adventure/apps/web/src/components/history/HistoryPanel.tsx`: link
- `typing-adventure/apps/web/src/components/profiles/ChildManager.tsx`: link từng con
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`: link từng học sinh
- `typing-adventure/apps/web/src/styles/report.css`: kiểu màn hình và bản in
- `typing-adventure/apps/web/src/styles/globals.css`: import
- `typing-adventure/apps/web/src/styles/certificate.css`: giới hạn luật ẩn khi in vào trang giấy khen
- `typing-adventure/apps/web/src/styles/__tests__/report-print.test.ts`: kiểm luật in ở mức CSS
- `typing-adventure/apps/web/e2e/progress-report.spec.ts`: E2E

## Interface chạm tới
- Engine export mới: `REPORT_PERIODS`, `getReportRange`, `buildProgressReport` và các kiểu `Report*`, `ProgressReport`.
- `GET /api/reports/progress?days=7|30&student=<id>` trả `{ student: { id, name, avatar }, report }`; 400 khi `days` sai, 401 khi chưa đăng nhập, 404 `Student not found` khi không có quyền hoặc không tồn tại, 500 khi lỗi DB.
- Trang `/report` và `/report?student=<id>`.

## Cách kiểm
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đạt.
- `pnpm --filter @typing-adventure/web test:integration` đạt (cần Postgres, schema `wt_*`).
- `pnpm --filter @typing-adventure/web test:e2e e2e/progress-report.spec.ts` đạt; gồm số trang và khổ PDF của báo cáo và giấy khen.

## Lịch sử
- v1 2026-12-25 14:45: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 4; phần API còn lại, giao diện và CSS in lấy theo bảng Requirements và mục Rủi ro. Thêm `report-print.test.ts` vì sandbox không mở được trình duyệt.
- v2 2026-12-25 14:50: `.gitignore` có mẫu `reports/` (báo cáo Stryker) chặn luôn `src/app/api/reports/`, nên thêm một dòng ngoại lệ.
