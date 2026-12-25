# Plan: Mỗi phòng đua một hẹn giờ kết thúc ván

Trạng thái: approved
Lesson/PR: phiếu "Phòng đua: mỗi phòng một hẹn giờ kết thúc, huỷ khi xong; hiện chưa ai về đích thì ván không có hạn"

## Mục tiêu
- Ván luôn có hạn: 60 giây sau người về đích đầu tiên, hoặc 5 phút sau `race_start` nếu chưa ai về đích. Mỗi phòng tối đa một hẹn giờ, huỷ khi ván kết thúc hoặc phòng đóng.
- Phòng chờ bị dọn vì không hoạt động thì client được báo bằng `room_closed` và về lại sảnh kèm thông báo.
- Không làm: gia hạn cho người gõ chậm, phát `room_closed` khi đóng phòng 30 giây sau `race_end`, lưu state phòng ra ngoài bộ nhớ.

## File thay đổi
- `docs/plans/20261225-phong-dua-moi-phong-mot-hen-gi.md`: plan của PTL, có bảng Requirements AC-01..AC-07
- `docs/plans/20261225-hen-gio-ket-thuc-van-dua.md`: plan này
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`: hẹn giờ theo phòng, `cleanupStaleRooms` trả danh sách phòng đã đóng
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`: đặt hẹn giờ, phát `room_closed`
- `typing-adventure/apps/web/src/lib/multiplayer/types.ts`: event `room_closed`
- `typing-adventure/apps/web/src/lib/multiplayer/room-closed.ts`: hàm thuần `applyRoomClosed`
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`: nghe `room_closed`
- `typing-adventure/packages/i18n/src/vi.ts`: key `mpRoomClosedInactive`
- `typing-adventure/packages/i18n/src/en.ts`: key `mpRoomClosedInactive`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`: thêm ca mới, giữ ca cũ
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-deadline.test.ts`: unit test hẹn giờ
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/room-closed.test.ts`: unit test `applyRoomClosed`

## Interface chạm tới
- `race-room.ts`: thêm `MAX_RACE_MS`, `startRaceDeadline`, `startFinishDeadline`, `clearRaceDeadline`; `cleanupStaleRooms(): string[]`.
- Event server → client mới: `room_closed { roomId, reason: 'inactive' }`.
- `applyRoomClosed(state, roomId, initial, message)`.

## Cách kiểm
Từ `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer`: pass, test cũ không bị sửa
- `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm build`
- `dev:ws`: vào đua không gõ, sau 5 phút cả hai thấy kết quả; để yên ở phòng chờ, sau 5–6 phút về sảnh kèm thông báo

## Lịch sử
- v1 2026-12-25 12:46: bản đầu.
