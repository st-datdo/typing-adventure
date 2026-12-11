# Plan: tách lưu DB và đếm ngược khỏi socket-gateway

Trạng thái: draft
Lesson/PR: Hub task 6db905ab (đề xuất quét "Function không phù hợp")

## Mục tiêu
- `socket-gateway.ts` chỉ nhận sự kiện và điều phối: ghi DB kết quả race chuyển sang module mới `race-persistence.ts`; vòng đếm ngược 3-2-1-0 và hẹn giờ đóng phòng chuyển vào `race-room.ts` (`runCountdown`, `scheduleClose`).
- Lỗi ghi DB không còn bị nuốt hai lần: `saveRaceResult` để lỗi lan ra, `finishRace` log bằng `console.error` (giống `rate-limit.ts` đang dùng `console.warn`). Snapshot phòng (code/text/level/startedAt) được lấy trước `endRace`, bỏ fallback `roomId.slice(0,6)` và `text: ''`.
- `create_room` kiểm level bằng `isLevel` mới của game-engine thay cho mảng viết cứng; xoá comment trong hai file bị sửa (`socket-gateway.ts`, `race-room.ts`) theo quy ước repo.
- Cố ý không làm: không đổi contract event (`types.ts`, `socket-client.ts`), không đổi thời gian (đếm 3,2,1,0 mỗi 1s, race bắt đầu ở 4s, đóng phòng sau 30s, timeout 60s sau người về đích đầu), không sửa `CLAUDE.md` (đề xuất nói CLAUDE.md có quy tắc "gateway chỉ xử lý sự kiện" nhưng CLAUDE.md hiện không có câu đó).

## Requirements
| ID | EARS | Test |
|---|---|---|
| MP-01 | WHEN `saveRaceResult(snapshot, results)` chạy và DB chưa có `raceRoom` với `snapshot.code` THE SYSTEM SHALL gọi `prisma.raceRoom.create` một lần với `code`, `text`, `level` của snapshot và `status: 'FINISHED'`, rồi gọi `prisma.raceResult.upsert` đúng `results.length` lần với `roomId` là id vừa tạo | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts` |
| MP-02 | WHEN `saveRaceResult` chạy và DB đã có `raceRoom` với `snapshot.code` THE SYSTEM SHALL gọi `prisma.raceRoom.update` với `status: 'FINISHED'` cho id đó, không gọi `create`, và upsert mỗi kết quả với `roomId` là id đó | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts` |
| MP-03 | IF ghi DB lỗi khi race kết thúc (Prisma reject) THEN THE SYSTEM SHALL vẫn emit `race_end` cho room và gọi `console.error` đúng 1 lần với thông điệp chứa `roomId` | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts` |
| MP-04 | WHEN `runCountdown(roomId, { onTick, onStart })` được gọi cho phòng `WAITING` THE SYSTEM SHALL trả `true`, gọi `onTick` với 3, 2, 1, 0 lần lượt ở 1000/2000/3000/4000 ms, và ở 4000 ms gọi `onStart` một lần với phòng có `status: 'RACING'` và `startedAt` khác null | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-countdown.test.ts` |
| MP-05 | IF phòng không ở `WAITING` (hoặc không tồn tại) khi gọi `runCountdown` THEN THE SYSTEM SHALL trả `false` và sau 5000 ms không gọi `onTick` lẫn `onStart` | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-countdown.test.ts` |
| MP-06 | WHEN gọi `isLevel(x)` từ `@typing-adventure/game-engine` THE SYSTEM SHALL trả `true` cho đúng các phần tử của `LEVELS` (`['easy','medium','hard']`, bằng tập key của `WORDS`) và `false` cho `'expert'`, `''`, `'EASY'` | `typing-adventure/packages/game-engine/src/__tests__/levels.test.ts` |

## Ngoài phạm vi
- Không sửa `CLAUDE.md` / `.claude/rules/multiplayer.md`.
- Không đổi timeout 60s trong handler `finish` sang hằng `RACE_TIMEOUT_MS` (đang khai báo nhưng không dùng), không chống gọi `finishRace` hai lần, không đổi `RoomState.level` sang kiểu `Level`.
- Không thêm Sentry/logger mới; chỉ `console.error`.
- Không đổi schema Prisma, event Socket.IO, `server.ts`.

## Hành vi không đổi
- Đếm ngược phát `countdown` 3,2,1,0 rồi `race_start` ở 4s khi mọi người (>=2) ready — test hồi quy mới trong `socket-gateway.test.ts` (tên bắt đầu `regression:`) qua fake io.
- `create_room` với level sai vẫn emit `error` `{ code: 'INVALID_LEVEL' }` — test hồi quy trong `socket-gateway.test.ts`.
- Phòng vẫn còn ở 29 999 ms sau `race_end` và bị đóng ở 30 000 ms — test hồi quy trong `socket-gateway.test.ts`.
- Logic engine giữ nguyên — `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`, `pnpm test`.

## File thay đổi
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts`: tạo, MP-01, MP-02 (mock `@typing-adventure/db`).
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-countdown.test.ts`: tạo, MP-04, MP-05 (fake timers).
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`: tạo, MP-03 và các test hồi quy (fake io/socket, fake timers, mock `@typing-adventure/db` reject, spy `console.error`).
- `typing-adventure/packages/game-engine/src/__tests__/levels.test.ts`: tạo, MP-06.
- `typing-adventure/apps/web/src/lib/multiplayer/race-persistence.ts`: tạo, `saveRaceResult`, import tĩnh `prisma`, bỏ qua khi `results` rỗng, không try/catch.
- `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`: thêm `runCountdown`, `scheduleClose`; xoá comment.
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`: `player_ready` gọi `RaceRoom.runCountdown` (emit trong callback); `finishRace` lấy snapshot → `endRace` → emit `race_end` → `saveRaceResult(...).catch(console.error)` → `RaceRoom.scheduleClose(roomId, 30_000)`; xoá `saveRaceToDb`; `create_room` dùng `isLevel`; xoá comment.
- `typing-adventure/packages/game-engine/src/levels.ts`: tạo, `LEVELS` và `isLevel`.
- `typing-adventure/packages/game-engine/src/index.ts`: export `LEVELS`, `isLevel`.
- `docs/plans/socket-gateway-split.md`: file plan Hub ghi sau khi duyệt (tên do Hub chọn).

Ghi chú vai: test-writer chỉ tạo 4 file `__tests__` (+ commit file plan); implementer chỉ sửa 5 file code nguồn.

## Interface chạm tới
- Mới `race-persistence.ts`: `saveRaceResult(snapshot: RaceSnapshot, results: RaceResultData[]): Promise<void>`, type `RaceSnapshot = Pick<RoomState, 'code' | 'text' | 'level' | 'startedAt'>`.
- Mới `race-room.ts`: `runCountdown(roomId: string, handlers: { onTick: (seconds: number) => void; onStart: (room: RoomState) => void }): boolean`, `scheduleClose(roomId: string, delayMs: number): void`.
- Mới game-engine: `LEVELS: readonly Level[]`, `isLevel(value: string): value is Level`.
- Bỏ hàm nội bộ `saveRaceToDb` (không export). Event Socket.IO, route HTTP, env, dependency: không đổi.

## Cách kiểm
- Worktree chưa có `node_modules`: `pnpm install` rồi `pnpm --filter @typing-adventure/db db:generate` (trong `typing-adventure/`).
- Vai test-writer: `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer` và `pnpm --filter @typing-adventure/game-engine exec vitest run levels` → đỏ: MP-01/02 vì chưa có module `race-persistence`, MP-03 vì `console.error` không được gọi (lỗi bị nuốt), MP-04/05 vì `runCountdown is not a function`, MP-06 vì `isLevel` chưa export; các test `regression:` xanh.
- Vai implementer: cùng lệnh → xanh hết; thêm `pnpm typecheck`, `pnpm lint` (0 error), `pnpm test`.
- `grep -n "//" .../multiplayer/{socket-gateway,race-room}.ts` không còn comment; `grep -n prisma .../socket-gateway.ts` rỗng.

## Lịch sử
- v1 2026-12-11 15:31: bản đầu.
- 11/12/2026: duyệt
