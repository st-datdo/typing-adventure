# Plan: Ẩn khỏi bảng xếp hạng

Trạng thái: approved
Lesson/PR: phiếu "Cờ hideFromLeaderboard chỉ có tác dụng ở thử thách ngày và không có công tắc nào để bật" (chi tiết: `docs/plans/20261225-co-hidefromleaderboard-chi-co.md`)

## Mục tiêu
- Người đã bật `hideFromLeaderboard` không còn ở `/api/leaderboard` (cả ba kỳ), `meta.total` không tính họ, phân trang và rank liên tục.
- Bảng cài đặt có công tắc "Ẩn khỏi bảng xếp hạng"; chưa đăng nhập thì công tắc bị khoá và có câu báo.
- Cố ý không làm: không đổi bảng bạn bè, không đổi bảng thử thách ngày, không thêm index hay migration.

## File thay đổi
- `docs/plans/20261225-an-khoi-bang-xep-hang.md`: plan này
- `docs/plans/20261225-co-hidefromleaderboard-chi-co.md`: plan của PTL
- `typing-adventure/apps/web/src/lib/leaderboard-query.ts`: lọc người ẩn trong CTE `best` và trong phép đếm
- `typing-adventure/apps/web/src/app/api/leaderboard/route.ts`: bật lọc cho danh sách và total
- `typing-adventure/apps/web/src/lib/settings-schema.ts`: khoá đã khai báo sẵn; bỏ khỏi `SERVER_ONLY_SETTING_KEYS` vì store nay đã gửi
- `typing-adventure/apps/web/src/stores/settings-store.ts`: state, setter, nạp từ server
- `typing-adventure/apps/web/src/components/settings/HideFromLeaderboardField.tsx`: công tắc
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: gắn công tắc
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: chữ
- `typing-adventure/apps/web/src/components/settings/__tests__/HideFromLeaderboardField.test.tsx`: AC-01, AC-02
- `typing-adventure/apps/web/src/stores/__tests__/settings-hide-leaderboard.test.ts`: AC-03
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-hide-leaderboard.test.ts`: AC-04
- `typing-adventure/apps/web/src/app/api/__tests__/leaderboard-hidden.int.test.ts`: AC-05, AC-06, AC-07

## Interface chạm tới
- `findBestSessions` và `countRankedUsers` nhận thêm `excludeHidden?: boolean`, mặc định không lọc.
- Store có thêm `hideFromLeaderboard` và `setHideFromLeaderboard`.
- HTTP: hình dạng request và response không đổi. Env, dependency: không.

## Cách kiểm
- Trong `typing-adventure/`: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` đều qua.
- `pnpm --filter @typing-adventure/web test:integration` với schema `wt_<slug>` qua.

## Lịch sử
- v1 2026-12-25 15:42: bản đầu.
