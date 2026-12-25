# Plan: Menu chơi chỉ tải danh sách bộ từ khi mở, từ của bộ chỉ tải khi chọn

Trạng thái: approved
Lesson/PR: phiếu Hub, chi tiết ở `20261225-menu-choi-chi-tai-danh-sach-bo.md`

## Mục tiêu
- Vào màn gõ không gọi `/api/wordpacks`; mở menu lần đầu mới tải danh sách tóm tắt (không có `words`), chọn bộ nào thì tải từ của đúng bộ đó.
- Tải lỗi thì giữ bộ và ván đang có, báo cho bé biết; phản hồi muộn không ghi đè lựa chọn mới hay ván đang gõ.
- Không làm: phân trang quá 100 bộ trong menu, đổi trang admin.

## File thay đổi
- `docs/plans/20261225-menu-tai-bo-tu-khi-mo.md`: plan này
- `docs/plans/20261225-menu-choi-chi-tai-danh-sach-bo.md`: plan chi tiết của PTL
- `typing-adventure/apps/web/src/app/api/wordpacks/route.ts`: tham số `view`
- `typing-adventure/apps/web/src/app/api/wordpacks/__tests__/wordpacks-summary.test.ts`: AC-03, AC-07
- `typing-adventure/apps/web/src/app/api/__tests__/wordpacks-summary.int.test.ts`: AC-03, AC-07 trên DB thật
- `typing-adventure/apps/web/src/lib/api/wordpacks.ts`: `getWordPacks` xin tóm tắt, thêm `getWordPack`
- `typing-adventure/apps/web/src/lib/api/index.ts`: export
- `typing-adventure/apps/web/src/lib/word-pack-loader.ts`: logic tải thuần
- `typing-adventure/apps/web/src/lib/__tests__/word-pack-loader.test.ts`: AC-02, AC-05, AC-06
- `typing-adventure/apps/web/src/hooks/useWordPackMenu.ts`: nối logic tải với menu
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: dùng hook
- `typing-adventure/apps/web/src/components/layout/WordPackField.tsx`: trạng thái đang tải và lỗi
- `typing-adventure/apps/web/src/components/layout/__tests__/WordPackField.test.tsx`: AC-05, AC-06
- `typing-adventure/packages/i18n/src/vi.ts`: `wordPackLoadFailed`
- `typing-adventure/packages/i18n/src/en.ts`: `wordPackLoadFailed`
- `typing-adventure/apps/web/e2e/word-pack-menu.spec.ts`: AC-01, AC-02, AC-04, AC-05, AC-06
- `typing-adventure/apps/web/e2e/lesson-word-pack.spec.ts`: mock thêm route chi tiết

## Interface chạm tới
- `GET /api/wordpacks?view=full|summary`, mặc định `full` như cũ
- `getWordPack(id)`, `WordPackDetail`; `WordPackSummary` bỏ `words`
- `createWordPackListLoader(fetchList)`, `createWordPackPicker(fetchPack)`, `hasTypedSince(before, now)`
- `useWordPackMenu({ open, selectedWordPackId, onWordPackChange })`
- `WordPackField` thêm prop `pendingPackId`, `loadFailed`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`: 0 error
- `pnpm --filter @typing-adventure/web test:integration`: pass (cần DB, schema `wt_*`)
- `pnpm --filter @typing-adventure/web test:e2e word-pack-menu lesson-word-pack kr-sidenav`: pass

## Lịch sử
- v1 2026-12-25 11:31: bản đầu. Mục Cách làm trong plan của PTL bị cắt giữa bước 3, phần còn lại suy từ Requirements: bé đã gõ tiếp trước khi từ về thì bỏ lượt chọn đó, ô chọn quay về bộ đang dùng.
