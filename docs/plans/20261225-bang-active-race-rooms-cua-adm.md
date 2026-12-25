# Bảng "Active Race Rooms" của admin luôn trống vì phòng đang đua chỉ nằm trong bộ nhớ, không có trong DB

## File thay đổi

- `docs/plans/20261225-phong-dua-dang-hoat-dong-admin.md`
- `typing-adventure/apps/web/src/lib/multiplayer/active-rooms.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/active-rooms.test.ts`
- `typing-adventure/apps/web/src/app/api/admin/stats/route.ts`
- `typing-adventure/apps/web/src/app/api/admin/stats/__tests__/admin-stats-rooms.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/admin-stats.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi có một phòng đang chờ với 2 người, GET /api/admin/stats trả activeRooms gồm đúng một phòng với đúng code, level, status WAITING, playerCount 2, maxPlayers 4 và createdAt là chuỗi ngày hợp lệ; dashboard hiện 2/4. | Unit test admin-stats-rooms.test.ts: dựng gateway với io giả, u1 tạo phòng, u2 vào phòng, gọi GET và so activeRooms. Đọc page.tsx xác nhận cột Players hiện playerCount/maxPlayers. |
| AC-02 | Phòng chuyển sang COUNTDOWN rồi RACING thì lần gọi API kế tiếp trả đúng trạng thái mới. | Unit test với fake timers: cả hai người sẵn sàng, gọi GET thấy COUNTDOWN; tua 4000 ms, gọi GET thấy RACING. |
| AC-03 | Phòng đã FINISHED (kể cả trong 30 giây trước khi đóng) và phòng đã đóng không có trong activeRooms. | Unit test active-rooms.test.ts: endRace rồi kiểm danh sách không còn phòng dù getRoom vẫn trả phòng; closeRoom một phòng WAITING rồi kiểm danh sách không còn phòng đó. |
| AC-04 | playerCount là số người trong phòng tại lúc gọi: thêm người thì tăng, người rời phòng thì giảm. Route không còn truy vấn RaceRoom hay đếm RaceResult. | Unit test: joinRoom và leaveRoom rồi so playerCount. Đọc route.ts xác nhận không còn prisma.raceRoom và _count.results. |
| AC-05 | Danh sách phòng đọc được khi bên ghi và bên đọc là hai bản module khác nhau trong cùng tiến trình; khi chưa có gateway nào chạy thì trả mảng rỗng, không lỗi. | Unit test: publish ở bản module thứ nhất, vi.resetModules(), import lại rồi readActiveRooms() vẫn thấy phòng; xoá khoá globalThis thì trả []. |
| AC-06 | Mỗi phần tử activeRooms chỉ có id, code, status, level, maxPlayers, playerCount, createdAt; người không phải admin vẫn bị chặn và không nhận dữ liệu phòng. | Unit test so Object.keys của phần tử; mock requireAdmin trả lỗi 403 thì response là 403 và không có activeRooms. |
| AC-07 | Lỗi DB vẫn trả 500 với thông báo chung 'Failed to fetch admin stats', và các số liệu thống kê khác giữ nguyên. | Chạy admin-stats.int.test.ts sau khi đổi failOn sang truy vấn còn tồn tại (User.count); mọi test trong file đều qua. |

## Vấn đề

API thống kê admin tìm RaceRoom có status WAITING/COUNTDOWN/RACING trong DB. Nhưng phòng đua sống trong Map ở race-room.ts, và nơi ghi DB đã đọc là saveRaceResult chỉ chạy sau khi đua xong, luôn ghi status FINISHED. Vì vậy truy vấn này không khớp phòng nào và dashboard luôn hiện "No active race rooms". Cột Players cũng sai nghĩa: playerCount lấy từ số kết quả đua (_count.results), không phải số người trong phòng.

## Cách làm

Chọn SỬA bảng, không bỏ và không ghi phòng đang chờ vào DB (không migration). Production và `dev:ws` chạy `server.ts`, Next và Socket.IO chung một tiến trình. Nhưng `server.ts` nạp `race-room.ts` qua tsx, còn route được Next bundle riêng. Vì vậy route import thẳng `race-room.ts` sẽ nhận một Map khác, luôn rỗng. Phải nối hai bên qua `globalThis`.

0. Viết `docs/plans/20261225-phong-dua-dang-hoat-dong-admin.md` theo `_template.md`, đánh dấu approved. Commit `test:` trước, rồi commit code không kèm file test.

1. `race-room.ts`: thêm hàm thuần đọc `listActiveRooms(): ActiveRoomSummary[]`. Hàm lấy từ Map `rooms`, bỏ phòng `FINISHED`, sắp `createdAt` giảm dần. Mỗi phần tử chỉ có `{ id: roomId, code, status, level, maxPlayers, playerCount: players.size, createdAt }`, với `createdAt` là chuỗi ISO. Không trả text, tên hay userId người chơi. Không giới hạn 20 phòng, vì tiêu đề bảng dùng `activeRooms.length` làm tổng số phòng. Người mất kết nối trong 15 giây chờ nối lại vẫn giữ chỗ nên vẫn được tính. Không đổi logic phòng hiện có và không chuyển các Map sang globalThis.

2. File mới `active-rooms.ts` trong `lib/multiplayer`: khai báo `ActiveRoomSummary`, `publishActiveRooms(source: () => ActiveRoomSummary[])` gán hàm nguồn vào một khoá `Symbol.for('typing-adventure.active-rooms')` trên `globalThis`, và `readActiveRooms()` gọi hàm nguồn đó, trả `[]` khi chưa có nguồn (chạy `next dev` không Socket.IO). Gán ở mọi NODE_ENV, không chỉ khi dev. File này không import `race-room.ts`; `race-room.ts` chỉ `import type` từ nó.

3. `socket-gateway.ts`: ở đầu `setupSocketGateway` gọi `publishActiveRooms(RaceRoom.listActiveRooms)`. Không đổi event nào.

4. `admin/stats/route.ts`: bỏ `prisma.raceRoom.findMany` khỏi `Promise.all`, trả `activeRooms: readActiveRooms()`, gọi trong khối try sau `requireAdmin()`. Giữ nguyên các khoá của response. Dashboard đã đọc đúng dạng dữ liệu này nên không cần sửa `page.tsx`.

5. Test:
- `active-rooms.test.ts` mới: test `listActiveRooms` và cầu nối. Mô phỏng 

## Cách kiểm thử

Trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/web exec vitest run active-rooms admin-stats-rooms race-room socket-gateway`
2. `pnpm typecheck`, `pnpm lint`, `pnpm test`
3. Có DB cục bộ với schema `wt_*`: `pnpm --filter @typing-adventure/web test:integration`
4. Kiểm tiến trình thật, vì unit test chỉ mô phỏng việc tách module: chạy `pnpm --filter @typing-adventure/web dev:ws`, mở hai phiên trình duyệt vào cùng một phòng đua, đăng nhập admin ở phiên thứ ba rồi mở `/admin/dashboard`. Bảng phải hiện mã phòng, WAITING, 2/4. Cho cả hai sẵn sàng, tải lại khi đang đua phải thấy RACING. Đua xong tải lại thì phòng biến mất.

## Rủi ro

- Import thẳng `listActiveRooms` vào route sẽ qua được unit test đơn giản nhưng luôn rỗng khi chạy thật; bắt buộc đi qua globalThis.
- Chỉ đúng khi Next và Socket.IO chung một tiến trình, một instance, đúng giới hạn hiện tại của multiplayer. Chạy `next dev` hoặc `next start` thì bảng rỗng, vì lúc đó cũng không có phòng đua.
- Dashboard không tự làm mới, phải tải lại trang; phiếu chỉ yêu cầu lần tải kế tiếp.
- Khoá trên globalThis tồn tại giữa các test trong cùng file, cần dọn sau mỗi test.
