# Plan: gom phần chung của các mini game

Trạng thái: approved
Lesson/PR: phiếu Hub "Mini game: gom phần hẹn giờ, nháy phím và màn kết thúc"

## Mục tiêu
- 4 mini game và LittlePlay dùng chung phần hẹn giờ (`useTimers`) và nháy phím (`useKeyFlash`); 4 mini game dùng chung đầu trang và màn kết thúc.
- Danh sách timer không dài dần theo số phím gõ: timer chạy xong thì bỏ khỏi danh sách.
- Không đổi hành vi người chơi thấy, không thêm dependency hay key i18n. Timer chỉ huỷ khi unmount, không huỷ khi voice hoặc lang đổi giữa ván (có chủ ý).

## File thay đổi
- `docs/plans/20261225-mini-game-gom-phan-hen-gio-nha.md`: plan của PTL, có bảng AC
- `docs/plans/20261225-gom-phan-chung-mini-game.md`: plan này
- `typing-adventure/apps/web/src/lib/timer-bag.ts`: túi timer thuần
- `typing-adventure/apps/web/src/lib/__tests__/timer-bag.test.ts`: AC-01
- `typing-adventure/apps/web/src/hooks/useTimers.ts`: hook giữ túi timer, dọn khi unmount
- `typing-adventure/apps/web/src/hooks/useKeyFlash.ts`: hook nháy phím
- `typing-adventure/apps/web/src/hooks/__tests__/useTimers.test.ts`: AC-02, tham chiếu ổn định, nháy phím
- `typing-adventure/apps/web/src/components/games/GameHeader.tsx`: đầu trang chung
- `typing-adventure/apps/web/src/components/games/GameEnd.tsx`: màn kết thúc chung
- `typing-adventure/apps/web/src/components/games/__tests__/game-shell.test.tsx`: AC-04
- `typing-adventure/apps/web/src/components/games/BalloonGame.tsx`: dùng phần chung
- `typing-adventure/apps/web/src/components/games/MeteorGame.tsx`: dùng phần chung
- `typing-adventure/apps/web/src/components/games/PictureGame.tsx`: dùng phần chung
- `typing-adventure/apps/web/src/components/games/DictationGame.tsx`: dùng phần chung
- `typing-adventure/apps/web/src/components/little/LittlePlay.tsx`: dùng useTimers, useKeyFlash
- `typing-adventure/apps/web/e2e/mini-game-shell.spec.ts`: AC-05, AC-06

## Interface chạm tới
- `createTimerBag(): { later(fn, ms), clear(), size() }`
- `useTimers(): later`
- `useKeyFlash(later, ms): [flash, show]`, `show(key)` trả id tăng dần từ 1
- `GameHeader({ icon, title, onBack, children })`
- `GameEnd({ message, stars, newBest, onAgain, onBack, children })`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run timer-bag useTimers game-shell`: đạt.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: đạt, 0 lỗi.
- `pnpm --filter @typing-adventure/web test:e2e mini-game-shell kr-games-hub big-keyboard-render`: đạt (cần trình duyệt).

## Lịch sử
- v1 2026-12-25 18:06: bản đầu.
