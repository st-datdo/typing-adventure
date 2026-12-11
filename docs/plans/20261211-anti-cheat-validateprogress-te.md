# Plan: anti-cheat progress check thành hàm thuần trong game-engine

Trạng thái: draft
Lesson/PR: không · Hub task 475041ef (đề xuất quét "Function không phù hợp")

## Mục tiêu
- Luật chống gian lận tiến độ multiplayer (index giảm, nhảy > 5 ký tự trong < 100 ms, WPM > `MAX_WPM`, khoảng phím < 20 ms, vượt độ dài văn bản, kick khi đủ 3 cờ) chuyển thành hàm thuần `evaluateProgress(prev, input, now) => { verdict, next }` trong `packages/game-engine/src/progress-check.ts`, cạnh `plausibility.ts`, có test Vitest.
- `apps/web/src/lib/multiplayer/anti-cheat.ts` chỉ giữ `Map<userId, state>`: gọi engine, ghi `next` vào Map. Đổi tên `validateProgress` → `recordProgress` (tên nói rõ là có ghi trạng thái); bỏ `flagOrKick` (việc tăng cờ + quyết định kick nằm trọn trong engine); bỏ `clearAllChecks` (không nơi nào gọi) và trường chết `keystrokeTimestamps`.
- Hành vi quan sát được từ client giữ nguyên: cùng ngưỡng, cùng thứ tự kiểm, cùng chuỗi reason, cùng kết quả `CHEAT_DETECTED` / bỏ qua progress.

## Requirements
Ký hiệu: `prev = { lastIndex, lastTimestamp, flagCount }`, `input = { currentIndex, wpm, textLength }`, `jump = currentIndex − prev.lastIndex`, `dt = now − prev.lastTimestamp`. `verdict` là `{ action: 'accept' }` hoặc `{ action: 'flag' | 'kick', reason }`. Thứ tự kiểm giữ như code cũ: giảm index → nhảy nhanh → WPM → khoảng phím → vượt độ dài.

| ID | EARS | Test |
|---|---|---|
| AC-01 | WHEN không vi phạm luật nào THE SYSTEM SHALL trả `verdict.action = 'accept'` và `next = { lastIndex: currentIndex, lastTimestamp: now, flagCount: prev.flagCount }`, không sửa object `prev` | `typing-adventure/packages/game-engine/src/__tests__/progress-check.test.ts` |
| AC-02 | IF `currentIndex` không phải số nguyên hoặc `wpm` không hữu hạn hoặc `wpm < 0` THEN THE SYSTEM SHALL trả `flag` reason `'Invalid progress payload'` (kiểm đầu tiên); IF `currentIndex < prev.lastIndex` THEN THE SYSTEM SHALL trả `flag` reason `'Index decreased'`; IF `currentIndex > textLength` THEN `flag` reason `'Index exceeds text length'`; cả hai: `next.flagCount = prev.flagCount + 1`, `next.lastIndex`/`lastTimestamp` = của `prev` | `progress-check.test.ts` |
| AC-03 | IF `jump > 5` và `dt < 100` THEN THE SYSTEM SHALL trả `flag` reason `'Index jumped too fast'`; `jump = 5` hoặc `dt = 100` (không vi phạm luật khác) thì `accept` | `progress-check.test.ts` |
| AC-04 | IF `wpm > MAX_WPM` (200) THEN THE SYSTEM SHALL trả `flag` reason `` `WPM too high: ${wpm}` ``; `wpm = 200` thì `accept` | `progress-check.test.ts` |
| AC-05 | IF `jump > 2` và `dt > 0` và `dt / jump < 20` THEN THE SYSTEM SHALL trả `flag` reason `` `Keystroke interval too fast: ${(dt/jump).toFixed(0)}ms` `` (vd jump 10, dt 150 → `'… 15ms'`); jump 3, dt 60 thì `accept` | `progress-check.test.ts` |
| AC-06 | IF một vi phạm làm `next.flagCount ≥ 3` THEN THE SYSTEM SHALL trả `kick` với cùng reason; `prev.flagCount = 1` + vi phạm thì vẫn `flag` | `progress-check.test.ts` |
| AC-07 | WHEN `recordProgress(userId, currentIndex, wpm, textLength)` được gọi THE SYSTEM SHALL dùng state đã lưu của user, lưu `next` vào Map và trả `{ valid, reason?, shouldKick }`: user chưa `initPlayerCheck` → `{ valid: true, shouldKick: false }`; vi phạm thứ 3 cùng user → `shouldKick: true`; progress hợp lệ sau đó dùng index mới làm mốc; `removePlayerCheck` + `initPlayerCheck` reset về 0 cờ | `typing-adventure/apps/web/src/lib/multiplayer/__tests__/anti-cheat.test.ts` |

## Ngoài phạm vi
- Đổi thứ tự trong `socket-gateway.ts` để kiểm `player.finished`/`room.status` trước anti-cheat: lệch state chỉ xảy ra khi client gửi progress ngoài `RACING` hoặc sau khi finish; `RaceRoom.updateProgress` vẫn chặn, không có hậu quả quan sát được hiện nay. Cần spec riêng nếu muốn đổi.
- Đổi ngưỡng/luật (20 ms, 5 ký tự/100 ms, 3 cờ), thêm luật mới, gửi keystroke log.
- Sửa `CLAUDE.md` (quy tắc "luật game ở game-engine" đã có sẵn, không cần thêm).
- Nối Redis / nhiều instance cho state anti-cheat.

## Hành vi không đổi
- `MAX_WPM = 200` dùng chung với `checkSessionPlausibility` — test hồi quy: `typing-adventure/packages/game-engine/src/__tests__/session-plausibility.test.ts` (SP-01).
- Gateway: `!valid && shouldKick` → emit `error CHEAT_DETECTED` + `handleLeave`; `!valid` khác → bỏ qua progress; `initPlayerCheck`/`removePlayerCheck` gọi ở cùng chỗ — kiểm bằng `pnpm typecheck` và đọc diff (gateway chỉ đổi tên hàm).
- Toàn bộ test engine + web hiện có xanh.

## File thay đổi
- `docs/plans/anti-cheat-progress-check.md`: plan này (Hub ghi sau khi duyệt).
- `typing-adventure/packages/game-engine/src/__tests__/progress-check.test.ts`: (test) AC-01..AC-06.
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/anti-cheat.test.ts`: (test) AC-07, dùng `vi.useFakeTimers()` + `vi.setSystemTime()` vì wrapper đọc `Date.now()`.
- `typing-adventure/packages/game-engine/src/progress-check.ts`: (code, thêm) hằng số + `createProgressCheckState`, `evaluateProgress`.
- `typing-adventure/packages/game-engine/src/index.ts`: (code) export hàm, hằng, type mới.
- `typing-adventure/apps/web/src/lib/multiplayer/anti-cheat.ts`: (code) chỉ giữ Map, `recordProgress` gọi engine; xoá `flagOrKick`, `clearAllChecks`, `keystrokeTimestamps`, `MIN_KEYSTROKE_INTERVAL_MS` cục bộ.
- `typing-adventure/apps/web/src/lib/multiplayer/socket-gateway.ts`: (code) `AntiCheat.validateProgress` → `AntiCheat.recordProgress`.

## Interface chạm tới
- game-engine export mới: `MIN_KEYSTROKE_INTERVAL_MS = 20`, `MAX_INDEX_BURST = 5`, `BURST_WINDOW_MS = 100`, `KICK_FLAG_COUNT = 3`, `createProgressCheckState(now: number): ProgressCheckState`, `evaluateProgress(prev: ProgressCheckState, input: ProgressInput, now: number): { verdict: ProgressVerdict; next: ProgressCheckState }`; types `ProgressCheckState`, `ProgressInput`, `ProgressVerdict`.
- web `anti-cheat.ts`: `validateProgress` đổi tên thành `recordProgress` (cùng tham số, cùng `CheatResult`); xoá `clearAllChecks` (0 nơi gọi). Chỉ `socket-gateway.ts` dùng module này.
- HTTP / socket event / env / dependency: không.

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/game-engine exec vitest run progress-check   # vai test-writer: đỏ vì thiếu module ../progress-check; vai implementer: xanh
pnpm --filter @typing-adventure/web exec vitest run anti-cheat               # test-writer: đỏ vì recordProgress không phải function; implementer: xanh
pnpm test        # engine + web xanh
pnpm typecheck   # 0 lỗi
pnpm lint        # 0 lỗi
bash ../scripts/ci/check-tdd-commits.sh origin/main HEAD   # OK
```
Commit: `test(anti-cheat): AC-01..AC-07` (gồm file plan), rồi `refactor(anti-cheat): move progress rules to game-engine` chỉ chạm file code.

## Lịch sử
- v1 2026-12-11 15:30: bản đầu.
- v2 2026-12-11 16:17: review L7 vòng 1: AC-02 thêm luật payload sai kiểu (`currentIndex` không phải số nguyên, `wpm` không hữu hạn hoặc âm) → `flag` reason `'Invalid progress payload'`, kiểm trước mọi luật khác, không ghi đè `lastIndex`. Lý do: NaN làm mọi phép so sánh false, được accept và ghi `lastIndex = NaN`, tắt các luật còn lại tới hết trận. Test cho luật này chưa có (vai implementer không được sửa test), cần thêm ở vòng sau.
- 11/12/2026: duyệt
- 11/12/2026: chấp nhận thêm `docs/plans/20261211-dua-voi-bong-ma-ky-luc-cua-chi.md`, `docs/plans/20261211-tach-luu-db-va-dem-nguoc-khoi.md`, `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`, `typing-adventure/apps/web/src/components/game/GameEngine.tsx`, `typing-adventure/apps/web/src/components/game/GhostMarker.tsx`, `typing-adventure/apps/web/src/components/game/WordDisplay.tsx`, `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`, `typing-adventure/apps/web/src/components/game/__tests__/GhostMarker.test.tsx`, `typing-adventure/apps/web/src/components/settings/GhostField.tsx`, `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`, `typing-adventure/apps/web/src/components/settings/__tests__/GhostField.test.tsx`, `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts`, `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-room-countdown.test.ts`, `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`, `typing-adventure/apps/web/src/lib/multiplayer/race-persistence.ts`, `typing-adventure/apps/web/src/lib/multiplayer/race-room.ts`, `typing-adventure/apps/web/src/stores/__tests__/settings-ghost.test.ts`, `typing-adventure/apps/web/src/stores/settings-store.ts`, `typing-adventure/apps/web/src/styles/game.css`, `typing-adventure/packages/game-engine/src/__tests__/ghost.test.ts`, `typing-adventure/packages/game-engine/src/__tests__/levels.test.ts`, `typing-adventure/packages/game-engine/src/ghost.ts`, `typing-adventure/packages/game-engine/src/levels.ts`, `typing-adventure/packages/game-engine/src/types.ts`, `typing-adventure/packages/i18n/src/en.ts`, `typing-adventure/packages/i18n/src/vi.ts`
