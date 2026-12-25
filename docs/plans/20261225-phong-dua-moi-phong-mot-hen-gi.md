# Phòng đua: mỗi phòng một hẹn giờ kết thúc, huỷ khi xong; hiện chưa ai về đích thì ván không có hạn

## File thay đổi

- `docs/plans/20261225-hen-gio-ket-thuc-van-dua.md`
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/types.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/room-closed.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-deadline.test.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/room-closed.test.ts`
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Mỗi phòng có tối đa một hẹn giờ kết thúc ván: phòng 4 người, 3 người lần lượt về đích thì số timer không tăng, và race_end phát đúng một lần, 60 giây sau người về đầu tiên (người về sau không gia hạn, kể cả khi người về đầu đã rời phòng). | socket-gateway.test.ts với fake timers: so vi.getTimerCount() ngay sau race_start và sau từng lần finish (bằng nhau); tua tới 59.999 ms rồi 60.000 ms tính từ lần finish đầu và đếm race_end. Thêm một ca người về đầu gửi leave_room trước khi người thứ hai về đích. |
| AC-02 | Hẹn giờ kết thúc ván bị huỷ khi mọi người về đích sớm và khi phòng đóng giữa ván. | Test với vi.getTimerCount(): gọi closeRoom khi đang RACING làm số timer giảm đúng 1; gọi endRace khi đang RACING cũng giảm đúng 1. Qua gateway: tất cả về đích rồi tua quá MAX_RACE_MS vẫn chỉ có một race_end. |
| AC-03 | Không ai về đích: phòng nhận đúng một race_end tại MAX_RACE_MS (hằng số export, 5 phút) sau race_start, không sớm hơn, và không nhận room_closed. | socket-gateway.test.ts: sau race_start tua MAX_RACE_MS - 1 thì có 0 race_end; tua thêm 1 ms thì có 1; tua thêm 2 phút vẫn là 1 và có 0 sự kiện room_closed. |
| AC-04 | Ván kết thúc do hết hạn vẫn giữ phòng đủ 30 giây sau race_end, không bị lượt dọn phòng đóng sớm. | Test: sau race_end do hết MAX_RACE_MS, tua 29.999 ms thì getRoom khác null, tua thêm 1 ms thì null. |
| AC-05 | Test RR-05 và các test regression có sẵn trong socket-gateway.test.ts, race-room.test.ts, race-room-countdown.test.ts vẫn đạt mà không đổi nội dung kiểm. | Chạy pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer và xem diff: các test cũ không bị sửa. |
| AC-06 | Phòng chờ (WAITING) bị dọn vì hơn 5 phút không hoạt động thì phát đúng một room_closed { roomId, reason: 'inactive' } tới đúng phòng đó; phòng còn hoạt động không nhận sự kiện. | socket-gateway.test.ts: tạo hai phòng, một phòng có hoạt động mới (người vào thêm) trước mốc dọn; tua qua lượt dọn, kiểm roomEmits và getRoom của từng phòng. |
| AC-07 | Client nhận room_closed của phòng mình thì rời trạng thái phòng (roomId null, giữ connected) và có thông báo theo ngôn ngữ đang chọn; bỏ qua nếu là phòng khác hoặc đang xem kết quả (FINISHED). | room-closed.test.ts kiểm applyRoomClosed cho RACING, WAITING, phòng khác và FINISHED. Đọc MultiplayerProvider để xác nhận có listener room_closed dùng hàm này và t(); key mpRoomClosedInactive có trong cả vi.ts và en.ts. |

## Vấn đề

Trong socket-gateway, hẹn giờ 60 giây chỉ được đặt trong sự kiện 'finish', mỗi người về đích khi ván chưa xong lại tạo thêm một setTimeout, và không cái nào được huỷ khi ván kết thúc. Ngược lại, nếu chưa ai về đích thì không có hẹn giờ nào: các bé bỏ dở nhưng vẫn mở tab sẽ kẹt ở màn đua. Sau 5 phút không có hoạt động, cleanupStaleRooms xoá phòng trong bộ nhớ mà không phát sự kiện nào cho client, nên màn hình vẫn đứng yên ở trạng thái RACING.

## Cách làm

Trước hết viết docs/plans/20261225-hen-gio-ket-thuc-van-dua.md theo _template.md (trạng thái approved). Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code. Đọc lại các file sau khi phiếu e5523c25 đã merge và giữ nguyên thay đổi của phiếu đó.

1) race-room.ts
- Thêm `export const MAX_RACE_MS = 5 * 60 * 1000`; giữ RACE_TIMEOUT_MS = 60_000.
- Thêm Map cấp module `raceDeadlines: Map<roomId, { timer, kind: 'max' | 'finish' }>`. Không gắn timer vào RoomState.
- `startRaceDeadline(roomId, onExpire)`: đặt hẹn giờ MAX_RACE_MS, kind 'max'.
- `startFinishDeadline(roomId, onExpire)`: nếu hẹn giờ hiện tại đã là 'finish' thì không làm gì; ngược lại clear cái cũ và đặt RACE_TIMEOUT_MS, kind 'finish'. Không dựa vào rank === 1 để nhận ra người về đầu, vì rank bị tính lại khi người về đích rời phòng.
- Cả hai dùng chung một hàm nội bộ: clear cái cũ trước khi đặt; khi hết giờ xoá mục khỏi Map rồi chỉ gọi onExpire nếu phòng còn tồn tại và status là RACING.
- `clearRaceDeadline(roomId)` được gọi trong `endRace` và `closeRoom`, nhờ vậy mọi đường kết thúc/đóng phòng (hết người, tất cả mất kết nối, dọn phòng) đều huỷ hẹn giờ.
- `endRace` cập nhật `room.lastActivityAt = Date.now()`. Bắt buộc: ván hết hạn sau 5 phút im lặng sẽ bị cleanup đóng ngay lượt sau, trước khi hết 30 giây xem kết quả, nếu không cập nhật.
- `cleanupStaleRooms()` trả về `string[]` là roomId đã đóng, và bỏ qua phòng RACING vì các phòng đó đã có hẹn giờ riêng (tránh đua giữa hai mốc 5 phút). Phòng RACING luôn phải đi qua race_end.

2) socket-gateway.ts
- Trong onStart của runCountdown: emit race_start rồi gọi `startRaceDeadline(roomId, () => finishRace(io, roomId))`.
- Trong 'finish': allFinished thì finishRace; ngược lại gọi `startFinishDeadline(...)` thay cho setTimeout.
- setInterval dọn phòng: với mỗi roomId trả về, emit `room_closed` `{ roomId, reason: 'inactive' }` tới đúng phòng đó. Việc đóng phòng 30 giây sau race_end (scheduleClose) KHÔNG phát room_closed, vì bé đang xem

## Cách kiểm thử

Trong typing-adventure/: `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer`, sau đó `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). Kiểm tay nếu có môi trường: `pnpm --filter @typing-adventure/web dev:ws`, mở hai trình duyệt với hai tài khoản. (a) Vào đua rồi không gõ: sau 5 phút cả hai thấy bảng kết quả. (b) Tạo phòng rồi để yên ở sảnh: sau khoảng 5–6 phút màn hình về menu sảnh kèm thông báo phòng đã đóng.

## Rủi ro

- Bé gõ rất chậm có thể bị kết thúc ván ở phút thứ 5 dù vẫn đang gõ; kết quả ghi DNF. Đây là giới hạn cố ý, chỉnh qua MAX_RACE_MS.
- Trùng file với các phiếu đang chạy: e5523c25 (race-room, socket-gateway; phiếu này làm sau nó), aacb5706 (MultiplayerProvider), 106b5d55 và nhiều phiếu khác (vi.ts, en.ts). Cần giữ sửa đổi ở các file này thật nhỏ và rebase cẩn thận.
- Nếu e5523c25 đổi cleanupStaleRooms hoặc closeRoom thì phải ghép với kiểu trả về string[] mới.
- Bỏ qua phòng RACING khi dọn chỉ an toàn nếu mọi ván bắt đầu qua gateway đều được đặt hẹn giờ; startRaceDeadline phải nằm trong onStart của runCountdown.
