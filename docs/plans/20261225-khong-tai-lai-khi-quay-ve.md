# Plan: Không tải lại dữ liệu người dùng khi quay về trang chính

Trạng thái: approved
Lesson/PR: phiếu "Mỗi lần quay lại trang chính đều tải lại" (chi tiết và AC: `docs/plans/20261225-moi-lan-quay-lai-trang-chinh-d.md`)

## Mục tiêu
- Cùng một người dùng: hồ sơ, thống kê, lịch sử, huy hiệu và tiến độ của bé chỉ tải một lần cho tới khi reload, đăng xuất hoặc đổi bé.
- Lần tải lỗi được thử lại ở lần mount sau; ván chơi xong trong lúc chờ mạng không bị ghi đè.
- Không làm: đồng bộ thay đổi từ thiết bị khác khi chưa reload; đổi API.

## File thay đổi
- `docs/plans/20261225-moi-lan-quay-lai-trang-chinh-d.md`: plan của PTL
- `docs/plans/20261225-khong-tai-lai-khi-quay-ve.md`: file này
- `typing-adventure/apps/web/src/lib/user-load.ts`: `createUserLoad`, `invalidateUserLoads`
- `typing-adventure/apps/web/src/lib/login-loads.ts`: `profileLoad`, `recordsLoad`, `achievementsLoad`
- `typing-adventure/apps/web/src/lib/child-sync-cache.ts`: bản tiến độ đã đồng bộ gần nhất, khoá theo userId
- `typing-adventure/apps/web/src/lib/achievement-sync.ts`: trả `Promise<boolean>`
- `typing-adventure/apps/web/src/lib/records-sync.ts`: trả `Promise<boolean>`, nhận `isCurrent`, tính `pending`, lỗi thì không ghi
- `typing-adventure/apps/web/src/lib/__tests__/records-sync.test.ts`: AC-07 và giá trị trả về
- `typing-adventure/apps/web/src/lib/__tests__/user-load.test.ts`: AC-04
- `typing-adventure/apps/web/src/lib/__tests__/login-loads.test.ts`: AC-03, AC-04, AC-05, AC-07
- `typing-adventure/apps/web/src/stores/records-store.ts`: `loadFromServer` nhận `pending`
- `typing-adventure/apps/web/src/stores/__tests__/records-store-pending-games.test.ts`: AC-05, AC-06
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`: xoá cờ đã tải
- `typing-adventure/apps/web/src/hooks/useProfileSync.ts`: dùng `profileLoad`
- `typing-adventure/apps/web/src/hooks/useChildProgressSync.ts`: bỏ GET khi đã đồng bộ, vẫn subscribe và đẩy phần chưa gửi
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: dùng `recordsLoad`, `achievementsLoad`
- `typing-adventure/apps/web/e2e/return-home-no-reload.spec.ts`: AC-01, AC-02

## Interface chạm tới
- `createUserLoad(load)` trả `{ run, isLoaded, invalidate }`; `invalidateUserLoads()`.
- `syncRecordsOnLogin(isCurrent?)` và `syncAchievementsOnLogin()` trả `Promise<boolean>`.
- `records.loadFromServer(serverRecords, serverHistory, pending = [])`.
- Không đổi route, env hay dependency.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run user-load login-loads records achievement-sync`: đạt hết.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không có lỗi.
- `pnpm --filter @typing-adventure/web test:e2e return-home-no-reload achievements-sync`: đạt hết.

## Lịch sử
- v1 2026-12-25 16:18: bản đầu. Plan của PTL bị cắt ở bước 4; phần còn lại (gộp `pending`, `child-sync-cache`, hook, GameEngine) suy từ Requirements, danh sách file và mục Rủi ro.
