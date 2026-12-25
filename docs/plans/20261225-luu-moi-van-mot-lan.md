# Plan: Lưu mỗi ván đúng một lần

Trạng thái: approved
Lesson/PR: phiếu Hub "Một ván có thể bị lưu nhiều lần khi phiên đăng nhập làm mới hoặc khi quay lại trang lúc bảng kết quả còn mở"; plan gốc của PTL: `docs/plans/20261225-mot-van-co-the-bi-luu-nhieu-la.md`

## Mục tiêu
- Mỗi ván chỉ ghi kỷ lục tại máy một lần và chỉ gửi `POST /api/sessions` một lần, dù phiên đăng nhập làm mới hay trang chính mount lại lúc bảng kết quả còn mở.
- Ván xong trước khi có phiên đăng nhập vẫn được lưu khi phiên tới; hai ván có số liệu giống nhau vẫn lưu đủ hai.
- Không làm: khoá chống trùng phía server (cần migration), tự gửi lại ván lưu thất bại, đổi `SessionProvider` hay `game-store`.

## File thay đổi
- `docs/plans/20261225-luu-moi-van-mot-lan.md`: plan này
- `docs/plans/20261225-mot-van-co-the-bi-luu-nhieu-la.md`: plan gốc của PTL
- `typing-adventure/apps/web/src/lib/finished-game-claims.ts`: đánh dấu ván đã xử lý theo danh tính object `GameResult`
- `typing-adventure/apps/web/src/lib/__tests__/finished-game-claims.test.ts`: AC-03, AC-04
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: chặn effect ghi kết quả tại máy chạy lại
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: chặn effect lưu lên server chạy lại
- `typing-adventure/apps/web/e2e/save-game-once.spec.ts`: AC-01, AC-02, AC-03, AC-05, AC-06

## Interface chạm tới
- `claimFinishedGame(task: 'record' | 'save', result: GameResult): boolean`: lần đầu của mỗi việc cho một ván trả `true`, các lần sau trả `false`

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run finished-game-claims record-finished-game` → pass
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` → 0 lỗi
- `set -a && . ../.wt-env && set +a`, rồi `pnpm --filter @typing-adventure/web test:e2e save-game-once achievements-sync` → pass

## Lịch sử
- v1 2026-12-25 16:56: bản đầu.
- v2 2026-12-25 16:58: AC-06 không giữ phản hồi phiên từ lúc mở trang, vì `useProfileSync` hiện màn chờ tới khi phiên tải xong nên chưa chơi được. E2E mở trang là khách, báo phiên đổi qua `BroadcastChannel('next-auth')` như khi đăng nhập ở tab khác, rồi giữ phản hồi phiên lần đó tới khi bảng kết quả hiện.
