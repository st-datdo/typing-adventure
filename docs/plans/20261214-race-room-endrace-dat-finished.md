# Plan: race-room — mỗi hàm làm đúng việc tên gọi

Trạng thái: draft
Lesson/PR: không · Hub task 93dcd27a (đề xuất quét "Function không phù hợp")

## Mục tiêu
- `endRace` chỉ xếp hạng, không đổi cờ `finished` của người chưa về đích (vẫn `false`, `finishTime: null`). Hạng của họ vẫn nối tiếp sau người đã xong, như hiện nay.
- `markDisconnected` chỉ đánh dấu mất kết nối và trả `{ roomId, room, allDisconnected }`. Việc đóng phòng khi mọi người đều mất kết nối chuyển sang gateway, nên `null` chỉ còn nghĩa "không tìm thấy". Hành vi quan sát được giữ nguyên: phòng vẫn đóng ngay.
- `joinRoom` giao nhánh "người đã ở trong phòng" cho `reconnectPlayer` thay vì tự viết lại. Kiểm tra này chạy trước kiểm tra phòng đầy, nên thành viên gửi lại `join_room` trong phòng 4/4 không còn bị báo `Room is full`.
- `RACE_TIMEOUT_MS` được export từ `race-room.ts` và gateway dùng nó thay cho `60_000` viết cứng. Khoảng chạy `cleanupStaleRooms` thành hằng có tên `CLEANUP_INTERVAL_MS`, giá trị vẫn 60 000. Xoá `getRoomByUser` vì không nơi nào gọi (đã grep cả `apps/web`).
- Cố ý không làm (xem Ngoài phạm vi): phần "xoá comment" của đề xuất là sai, `race-room.ts` không có comment nào; không sửa `CLAUDE.md`.

## Requirements
| ID | EARS | Test |
|---|---|---|
| RR-01 | WHEN `endRace(roomId)` chạy lúc còn người chưa về đích THE SYSTEM SHALL giữ `finished === false` cho người đó trong `getRoom(roomId).players`, và trả về kết quả của người đó với `position = (số người đã xong) + 1` và `finishTime = null` | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room.test.ts` |
| RR-02 | WHEN `markDisconnected(userId)` đánh dấu người cuối cùng còn kết nối của phòng THE SYSTEM SHALL trả `{ roomId, allDisconnected: true }` và giữ phòng (`getRoom(roomId)` khác `null`) | `race-room.test.ts` |
| RR-03 | WHEN `markDisconnected(userId)` chạy khi phòng vẫn còn người khác đang kết nối THE SYSTEM SHALL trả `allDisconnected: false` và đặt `disconnected = true` cho đúng người đó | `race-room.test.ts` |
| RR-04 | WHEN một người đã ở trong phòng `WAITING` đầy 4/4 và đang mất kết nối gọi `joinRoom(code, userId, …)` THE SYSTEM SHALL trả phòng không kèm `error`, đặt lại `disconnected = false` và giữ `players.size === 4` | `race-room.test.ts` |
| RR-05 | WHEN một người về đích và người kia chưa xong THE SYSTEM SHALL emit `race_end` đúng `RaceRoom.RACE_TIMEOUT_MS` (= 60 000) ms sau lần về đích đó: không emit lúc 59 999 ms, emit 1 lần lúc 60 000 ms | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts` |

## Ngoài phạm vi
- Xoá comment trong `race-room.ts`: file không có comment nào, đề xuất sai. Comment trong `types.ts` (`// Client → Server events`) không thuộc task này.
- Sửa `CLAUDE.md`: quy tắc "không thêm comment" đã có sẵn.
- Thêm cờ `dnf` mới cho `RoomPlayer`/DTO: không cần, vì `finished === false` cộng `position` trong `race_end` đã đủ phân biệt.
- Cho người cuối cùng mất kết nối được 15 s để vào lại (hiện phòng đóng ngay), và lưu kết quả khi cả phòng mất kết nối giữa trận: đây là thay đổi hành vi sản phẩm, cần spec riêng.
- Cho phép `joinRoom` vào lại khi phòng không còn `WAITING`: vẫn trả `Race already started` như cũ. Lúc kết nối lại, gateway đã gọi `reconnectPlayer` cho trường hợp này.
- Gỡ trùng lặp phía client (`MultiplayerProvider` đặt `finished: true` khi có `player_left`).

## Hành vi không đổi
- Đếm ngược 3-2-1-0 và `race_start` lúc 4000 ms — test hồi quy: `__tests__/race-room-countdown.test.ts` (MP-04, MP-05), `__tests__/socket-gateway.test.ts`.
- Phòng đóng sau 30 000 ms kể từ `race_end`, lỗi lưu DB được log — test hồi quy: `socket-gateway.test.ts` (MP-03 và regression).
- Thứ hạng trong `race_end`: người đã xong theo thứ tự về đích, sau đó tới người chưa xong — kiểm trong test RR-01 (`position` 1 và 2).
- Người duy nhất trong phòng mất kết nối thì phòng đóng ngay (`getRoom` → `null`) và không emit `player_disconnected`. Thêm test hồi quy `regression:` vào `socket-gateway.test.ts`; test này xanh ngay từ đầu.
- Mất kết nối khi còn người khác thì emit `player_disconnected`, sau 15 s gọi `handleLeave`. Logic này không đổi (gateway chỉ đọc thêm `allDisconnected`).
- Toàn bộ test engine và web hiện có vẫn xanh.

## File thay đổi
- `docs/plans/race-room-function-cleanup.md`: plan này (Hub ghi sau khi duyệt).
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room.test.ts`: (test, thêm) RR-01..RR-04, mỗi test dùng userId riêng vì state của module dùng chung.
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`: (test) RR-05 và regression "người duy nhất mất kết nối thì phòng đóng ngay"; thêm `fire('disconnect')` qua harness hiện có.
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`: (code) sửa `endRace` để không gán `finished`; `markDisconnected` bỏ `closeRoom`, trả `allDisconnected`; `joinRoom` kiểm thành viên trước khi kiểm phòng đầy và gọi `reconnectPlayer`; `export const RACE_TIMEOUT_MS`; xoá `getRoomByUser`.
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`: (code) dùng `RaceRoom.RACE_TIMEOUT_MS`; thêm `CLEANUP_INTERVAL_MS = 60_000`; nhánh disconnect: khi `info.allDisconnected` thì `RaceRoom.closeRoom(info.roomId)` và `userToSocket.delete(userId)`, không đặt timer.

## Interface chạm tới
- `race-room.ts`:
  - `markDisconnected(userId)` đổi kiểu trả về thành `{ roomId: string; room: RoomState; allDisconnected: boolean } | null`.
  - Export mới `RACE_TIMEOUT_MS = 60_000`.
  - Xoá export `getRoomByUser` (không nơi nào gọi).
  - `joinRoom` giữ nguyên chữ ký.
  - `endRace` giữ nguyên kiểu trả về `RaceResultData[] | null`.
- Chỉ `socket-gateway.ts` import `race-room` (ngoài test).
- Socket event, HTTP, env, dependency: không đổi.

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/web exec vitest run race-room.test
#   test-writer: đỏ — RR-01: finished là true; RR-02: thiếu allDisconnected / phòng đã bị đóng (getRoom null);
#   RR-03: allDisconnected undefined; RR-04: error 'Room is full'
pnpm --filter @typing-adventure/web exec vitest run socket-gateway
#   test-writer: RR-05 đỏ vì RaceRoom.RACE_TIMEOUT_MS undefined; regression xanh
pnpm test        # implementer: tất cả xanh
pnpm typecheck   # 0 lỗi
pnpm lint        # 0 lỗi
bash ../scripts/ci/check-tdd-commits.sh origin/main HEAD   # OK
```
Commit: `test(multiplayer): RR-01..RR-05` (gồm file plan), sau đó `refactor(multiplayer): split race-room responsibilities` chỉ chạm file code.

## Lịch sử
- v1 2026-12-14 15:40: bản đầu.
- 14/12/2026: duyệt
