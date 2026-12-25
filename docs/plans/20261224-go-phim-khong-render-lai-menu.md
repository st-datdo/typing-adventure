# Plan: Màn gõ chính không render lại menu đang đóng và toàn bộ phím ảo

Trạng thái: approved
Lesson/PR: phiếu Hub `20261225-man-go-chinh-moi-phim-khong-re`

## Mục tiêu
- Gõ khi menu đóng không render lại `SideNav` (AC-01).
- Chỉ phím ảo có class đổi mới render lại; giữ phím không render lại `Keyboard` (AC-02, AC-03).
- Menu, bấm phím ảo và chuỗi class giữ nguyên như cũ (AC-04 đến AC-07).
- Không làm: tách `GameEngine`, sửa `useGameEngine.ts`, `game-store.ts` hay `game-engine`; `WordDisplay`, `StatsBar`, `HandGuide` vẫn render theo mỗi phím.

## File thay đổi
- `docs/plans/20261225-man-go-chinh-moi-phim-khong-re.md`: plan của PTL
- `docs/plans/20261224-go-phim-khong-render-lai-menu.md`: plan này
- `typing-adventure/apps/web/src/lib/keyboard-visual.ts`: hàm thuần cho trạng thái và class của phím
- `typing-adventure/apps/web/src/lib/__tests__/keyboard-visual.test.ts`: test AC-03, AC-04
- `typing-adventure/apps/web/src/components/game/Keyboard.tsx`: `KeyCap` bọc memo, `onPress` ổn định qua ref
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: bọc memo
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: hai callback mở Cài đặt và Lịch sử dùng `useCallback`
- `typing-adventure/apps/web/e2e/typing-render.spec.ts`: e2e AC-01, AC-02, AC-03, AC-05, AC-06

## Interface chạm tới
- `lib/keyboard-visual.ts`: `addKey`, `removeKey`, `setFlash`, `clearFlash`, `keyClassName`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run keyboard-visual Keyboard`: xanh hết.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`: không lỗi.
- `PORT=3100 pnpm --filter @typing-adventure/web exec playwright test typing-render kr-sidenav kr-perf`: cần máy có trình duyệt.

## Lịch sử
- v1 2026-12-25 13:39: bản đầu. Plan của PTL bị cắt giữa bước 3; phần `GameEngine.tsx` suy từ mục "Nguyên nhân" (hai callback inline) và danh sách file.
