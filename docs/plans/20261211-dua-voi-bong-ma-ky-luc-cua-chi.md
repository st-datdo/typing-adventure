# Plan: GR · Đua với bóng ma kỷ lục của chính mình (pace ghost)

Trạng thái: approved
Lesson/PR: không · BACKLOG: không

## Mục tiêu
- Người chơi đơn (khách lẫn đã đăng nhập, không cần mạng/Socket.IO) bật được "bóng ma" trong Cài đặt: Tắt / Kỷ lục / Trung bình gần đây / Lần trước. Khi chơi, một nhân vật thỏ 🐰 chạy trên thanh tiến độ với tốc độ WPM mục tiêu lấy từ `records`/`history` sẵn có trong `records-store` (localStorage, hoặc dữ liệu server đã nạp vào store khi đăng nhập).
- Gõ xong văn bản nhanh hơn bóng ma thì màn kết quả hiện dòng "👻 Vượt chính mình!".
- Mặc định `off`, nên người chơi cũ thấy y như trước cho tới khi tự bật.
- Cố ý không làm: phát lại đúng nhịp keystroke, tốc độ tuỳ chỉnh, huy hiệu lưu vĩnh viễn (xem Ngoài phạm vi).

## Requirements
Engine mới `packages/game-engine/src/ghost.ts`, hàm thuần, không đụng DOM/timer. `GhostSource = 'off' | 'best' | 'average' | 'last'`, `GHOST_SOURCES`, `GHOST_AVERAGE_WINDOW = 5`. `history` mới nhất đứng đầu (như `records-store.addHistory`).

| ID | EARS | Test |
|---|---|---|
| GR-01 | WHEN `resolveGhostWpm(source, level, records, history)` được gọi với `source='off'` THE SYSTEM SHALL trả `null`; với `'best'` trả `records.bestWpm[level]`, hoặc `null` nếu giá trị đó ≤ 0 | `typing-adventure/packages/game-engine/src/__tests__/ghost.test.ts` |
| GR-02 | WHEN `source='last'` THE SYSTEM SHALL trả `wpm` của entry đầu tiên trong `history` có cùng `level`; WHEN `source='average'` trả `Math.round` trung bình `wpm` của tối đa 5 entry cùng `level` mới nhất; IF không có entry cùng `level` có `wpm > 0` THEN trả `null` | `ghost.test.ts` |
| GR-03 | WHEN `ghostIndex(wpm, elapsedSeconds, textLength)` được gọi THE SYSTEM SHALL trả `floor(wpm × 5 / 60 × elapsedSeconds)` kẹp trong `[0, textLength]`; `elapsedSeconds ≤ 0` hoặc `wpm ≤ 0` → `0` (vd 60 WPM, 2 s, dài 50 → 10; 60 WPM, 100 s, dài 50 → 50) | `ghost.test.ts` |
| GR-04 | WHEN `beatGhost(state, result, ghostWpm)` được gọi THE SYSTEM SHALL trả `true` chỉ khi `ghostWpm !== null`, `state.gameMode !== 'timeAttack'`, `state.currentIndex >= state.text.length` và `result.wpm > ghostWpm`; ngược lại `false` (gồm hoà WPM, hết mạng giữa chừng ở challenge). `supportsGhost(mode)` trả `false` chỉ với `'timeAttack'` | `ghost.test.ts` |
| GR-05 | WHEN app khởi tạo THE SYSTEM SHALL có `ghostSource = 'off'`; WHEN `setGhostSource(v)` THE SYSTEM SHALL lưu vào state + `partialize` (localStorage) và, nếu đã đăng nhập, gọi `updateSettings({ ghostSource: v })` sau debounce 300 ms (khách không gọi API); WHEN `loadFromServer` có `settings.ghostSource` hợp lệ THE SYSTEM SHALL nhận, giá trị lạ hoặc thiếu thì giữ nguyên | `typing-adventure/apps/web/src/stores/__tests__/settings-ghost.test.ts` |
| GR-06 | WHEN `GhostMarkerView` nhận `wpm = null` THE SYSTEM SHALL không render gì; WHEN `wpm` là số THE SYSTEM SHALL render `span.ghost-marker` có `aria-hidden="true"`, `style` `left:<percent>%`, `data-ahead="true"` khi người chơi đang dẫn trước (ngược lại `"false"`), chứa `🐰`. `GhostFieldView` render 4 lựa chọn (Tắt/Kỷ lục/Trung bình/Lần trước theo `lang`) và đánh dấu lựa chọn hiện tại | `typing-adventure/apps/web/src/components/game/__tests__/GhostMarker.test.tsx`, `typing-adventure/apps/web/src/components/settings/__tests__/GhostField.test.tsx` |
| GR-07 | WHEN `CelebrationModal` nhận `ghostWpm` và `beatGhost(...)` là `true` THE SYSTEM SHALL hiện chuỗi `celBeatGhost` ("👻 Vượt chính mình!" / "👻 You beat yourself!"); khi `false` hoặc không truyền `ghostWpm` THE SYSTEM SHALL không có chuỗi đó | `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx` |

## Ngoài phạm vi
- Phát lại đúng nhịp keystroke của lần kỷ lục: cần lưu timestamp từng phím (localStorage + cột DB mới), cỡ việc vừa, để đề xuất riêng.
- Nguồn "Tuỳ chỉnh WPM" và "cao nhất 24h": trẻ nhỏ khó dùng ô nhập số; 3 nguồn từ lịch sử là đủ cho bản đầu.
- Huy hiệu "Vượt chính mình" lưu vĩnh viễn trong `ACHIEVEMENTS`: cần đếm số lần thắng trong `UserRecord` và đồng bộ server/Prisma. Bản này chỉ hiện dòng chúc mừng ở màn kết quả.
- Bóng ma trong Time Attack (văn bản dài gấp 3, đua theo thời gian), multiplayer và các mini-game của nhóm `little`.
- Validate `ghostSource` ở `PUT /api/users/me/settings`: schema đang `.passthrough()` nên đã lưu được; client lọc giá trị lạ khi `loadFromServer` (GR-05).
- Lọc lịch sử theo game mode: `HistoryEntry` không có `gameMode`, nên kỷ lục/trung bình tính theo `level` như ô "Kỷ lục" trên StatsBar.

## Hành vi không đổi
- Khi `ghostSource='off'` (mặc định) không render marker, màn kết quả y như cũ — test hồi quy: `CelebrationModal.test.tsx` (KR-21, KR-10…), `apps/web/e2e/kr-game.spec.ts`, `kr-result.spec.ts`.
- Kết quả, điểm, kỷ lục, lịch sử không đổi: `processKeypress`/`calculateResult` không sửa — test hồi quy: `packages/game-engine/src/__tests__/engine.test.ts`, `apps/web/src/stores/__tests__/game-store-parity.test.ts`.
- Các setting cũ vẫn sync/persist như trước (version persist vẫn `1`) — test hồi quy: `apps/web/src/stores/__tests__/settings-effects.test.ts`.

## File thay đổi
- `typing-adventure/packages/game-engine/src/ghost.ts`: thêm `resolveGhostWpm`, `ghostIndex`, `beatGhost`, `supportsGhost`, `GHOST_SOURCES`, `GHOST_AVERAGE_WINDOW`.
- `typing-adventure/packages/game-engine/src/types.ts`: thêm type `GhostSource`.
- `typing-adventure/packages/game-engine/src/index.ts`: export các hàm/hằng/type trên.
- `typing-adventure/packages/game-engine/src/__tests__/ghost.test.ts`: test GR-01..04 (thêm).
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `ghostSource` + `setGhostSource` + nạp từ server.
- `typing-adventure/apps/web/src/stores/__tests__/settings-ghost.test.ts`: test GR-05 (thêm).
- `typing-adventure/apps/web/src/components/game/GhostMarker.tsx`: `GhostMarkerView` + `GhostMarker` (tự tick 100 ms từ `gameState.startTime`, gọi `ghostIndex`) (thêm).
- `typing-adventure/apps/web/src/components/game/__tests__/GhostMarker.test.tsx`: test GR-06 marker (thêm).
- `typing-adventure/apps/web/src/components/game/WordDisplay.tsx`: thêm prop `ghostSlot` render trong `.progress-bar`.
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: chốt `ghostWpm` (state cục bộ) mỗi khi `gameState.startTime === null` từ settings + records, truyền vào `WordDisplay` và `CelebrationModal`; không hiện khi `!supportsGhost(mode)`.
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`: prop tuỳ chọn `ghostWpm`, dòng `celBeatGhost`.
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`: thêm test GR-07.
- `typing-adventure/apps/web/src/components/settings/GhostField.tsx`: `GhostFieldView` + `GhostField` dùng `ChoiceCards` (columns 2) như `EffectsLevelField` (thêm).
- `typing-adventure/apps/web/src/components/settings/__tests__/GhostField.test.tsx`: test GR-06 field (thêm).
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: chèn `<GhostField />` sau `<EffectsLevelField />`.
- `typing-adventure/apps/web/src/styles/game.css`: style `.ghost-marker` (định vị tuyệt đối trên `.progress-bar`, transition `left`, tắt transition khi `prefers-reduced-motion`).
- `typing-adventure/packages/i18n/src/vi.ts`: key `ghostLabel`, `ghostDesc`, `ghostOff`, `ghostBest`, `ghostAverage`, `ghostLast`, `celBeatGhost`.
- `typing-adventure/packages/i18n/src/en.ts`: cùng các key trên.
- `docs/plans/ghost-racer.md`: file plan này.

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`: `resolveGhostWpm(source: GhostSource, level: Level, records: UserRecord, history: HistoryEntry[]): number | null`, `ghostIndex(wpm: number, elapsedSeconds: number, textLength: number): number`, `beatGhost(state: GameState, result: GameResult, ghostWpm: number | null): boolean`, `supportsGhost(mode: GameMode): boolean`, `GHOST_SOURCES`, `GHOST_AVERAGE_WINDOW`, type `GhostSource`.
- `useSettingsStore`: field `ghostSource`, action `setGhostSource`; settings JSON trên server có thêm key `ghostSource` (route không đổi, `.passthrough()`).
- Props mới tuỳ chọn: `WordDisplay.ghostSlot`, `CelebrationModal.ghostWpm`.
- Không có route HTTP, env, dependency hay migration mới.

## Cách kiểm
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run ghost` và `pnpm --filter @typing-adventure/web exec vitest run settings-ghost GhostMarker GhostField CelebrationModal` → đỏ vì thiếu module/export/prop (không phải lỗi cú pháp test).
- Vai implementer: các lệnh trên xanh; `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi) xanh.
- Kiểm tay (`pnpm dev`): Cài đặt → Bóng ma = Kỷ lục, chơi Classic: thỏ chạy trên thanh tiến độ; gõ nhanh hơn kỷ lục → "Vượt chính mình!"; chọn Tắt → không còn thỏ; Time Attack không có thỏ.

## Lịch sử
- v1 2026-12-11 15:31: bản đầu.
- 11/12/2026: duyệt
