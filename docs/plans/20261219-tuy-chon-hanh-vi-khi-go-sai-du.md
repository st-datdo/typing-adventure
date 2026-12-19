# Plan: Tuỳ chọn hành vi khi gõ sai (chặn / bắt buộc Backspace / bỏ qua lỗi)

Trạng thái: draft
Lesson/PR: Hub task 11f82202 (L6 TDD, L7 review)

Bối cảnh: hiện `processKeypress` (`packages/game-engine/src/engine.ts`) luôn giữ con trỏ đứng yên khi gõ sai, tức là "chặn ở lỗi thứ 1". Game không có Backspace và không có cài đặt nào về cách xử lý lỗi. Task thêm một cài đặt `errorMode` gồm 5 giá trị: `block` (như cũ, mặc định), `fix1`, `fix2`, `fix3` (con trỏ đi tiếp qua tối đa N lỗi chưa sửa, rồi dừng đến khi bé xoá lỗi bằng Backspace) và `free` (ghi nhận lỗi rồi đi tiếp, không cần sửa). Với đề xuất, tôi gộp `{mode, stopAfter}` thành một union string để dễ lưu, validate bằng zod và hiện trong ChoiceCards.

## Mục tiêu
- Phụ huynh/bé chọn được 5 cách xử lý lỗi trong Cài đặt. Lựa chọn lưu ở localStorage và đồng bộ vào `User.settings` (JSON) khi đã đăng nhập. Mặc định `block`, nên người dùng hiện tại không thấy gì thay đổi.
- Game chính (classic/lesson/timeAttack/challenge, cả custom text) áp dụng chế độ đã chọn. Ký tự gõ sai mà con trỏ đã đi qua hiện màu đỏ (`char--wrong`). Khi phải xoá lỗi mới gõ tiếp được thì hiện gợi ý "Nhấn ⌫ Backspace để sửa lỗi".
- Accuracy vẫn tính lỗi đã sửa: phím sai đã cộng vào `totalKeystrokes`, còn Backspace không đếm. Ký tự đúng gõ sau một lỗi chưa sửa không cộng điểm/combo, nên không thể kiếm điểm bằng cách gõ, xoá rồi gõ lại.

## Requirements
| ID | EARS | Test |
|---|---|---|
| EM-01 | WHERE `errorMode` là `block` hoặc không có, WHEN gõ sai THE SYSTEM SHALL giữ `currentIndex`, tăng `totalKeystrokes` 1, đặt `combo` 0 và không thêm vào `wrongIndices`; `processBackspace` trả về đúng state cũ | `packages/game-engine/src/__tests__/error-mode.test.ts` |
| EM-02 | WHERE `errorMode` là `fixN` (N=1..3), WHEN gõ sai lúc số lỗi chưa sửa < N THE SYSTEM SHALL tăng `currentIndex` 1 và thêm vị trí đó vào `wrongIndices`; WHEN đã có N lỗi chưa sửa THE SYSTEM SHALL bỏ qua phím không phải Backspace (state giữ nguyên, `totalKeystrokes` không đổi) và `needsBackspace(state)` = true | `packages/game-engine/src/__tests__/error-mode.test.ts` |
| EM-03 | WHERE `fixN`, WHEN `processBackspace` lúc còn lỗi chưa sửa THE SYSTEM SHALL lùi `currentIndex` 1 và bỏ vị trí đó khỏi `wrongIndices`; WHEN không còn lỗi chưa sửa THE SYSTEM SHALL trả về state cũ, không xoá được ký tự đã ghi điểm | `packages/game-engine/src/__tests__/error-mode.test.ts` |
| EM-04 | WHERE `fixN`, WHEN gõ đúng lúc còn lỗi chưa sửa THE SYSTEM SHALL tăng `currentIndex`, `totalKeystrokes`, `correctKeystrokes` mỗi cái 1, giữ nguyên `score`/`combo`, và không đặt `isFinished` khi tới cuối văn bản mà vẫn còn lỗi | `packages/game-engine/src/__tests__/error-mode.test.ts` |
| EM-05 | WHERE `errorMode` là `free`, WHEN gõ sai THE SYSTEM SHALL tăng `currentIndex` 1, thêm vào `wrongIndices`, đặt `isFinished` = true khi tới cuối văn bản; `processBackspace` trả về state cũ | `packages/game-engine/src/__tests__/error-mode.test.ts` |
| EM-06 | WHEN `setErrorMode('fix2')` lúc đã đăng nhập THE SYSTEM SHALL lưu vào store/localStorage và sau 300 ms gọi `updateSettings({ errorMode: 'fix2' })`; mặc định là `block`; `loadFromServer` bỏ qua giá trị lạ; `PUT /api/users/me/settings` trả 400 với `errorMode: 'turbo'` và 200 với `'fix2'` | `apps/web/src/stores/__tests__/settings-error-mode.test.ts`, `apps/web/src/app/api/users/me/settings/__tests__/settings-error-mode.test.ts` |
| EM-07 | WHEN game bắt đầu sau `setErrorMode(m)` của game-store THE SYSTEM SHALL đặt `gameState.errorMode = m`, và `handleBackspace()` cho kết quả giống `processBackspace`; `shouldCaptureBackspace` chỉ true với phím `Backspace` khi không mở panel/nav và game chưa xong; `WordDisplay` gắn `char--wrong` cho vị trí trong `wrongIndices` và hiện gợi ý khi `needsBackspace`; `ErrorModeFieldView` hiện 5 lựa chọn (vi/en), đúng ô đang chọn | `apps/web/src/stores/__tests__/game-store-error-mode.test.ts`, `apps/web/src/lib/__tests__/game-input.test.ts`, `apps/web/src/components/game/__tests__/word-display-error-mode.test.tsx`, `apps/web/src/components/settings/__tests__/ErrorModeField.test.tsx` |

## Ngoài phạm vi
- Typing test (`typing-test-store`), Adventure/campaign (`AdventurePlay`), đua multiplayer, mini-game và chế độ bé nhỏ (little) vẫn chặn như cũ. Những màn này không đặt `errorMode`, nên engine coi là `block`.
- Không khoá chế độ theo từng game mode, không đặt mặc định riêng theo nhóm tuổi, không có preset kiểu "Blind".
- Không đổi schema Prisma: `errorMode` nằm trong cột JSON `settings` có sẵn, không cần migration.
- Không đổi công thức `calculateResult`/`calculateStars`. Accuracy vẫn là `correct/total`.
- Không cập nhật README.

## Hành vi không đổi
- Mặc định `block`: gõ sai giữ con trỏ, reset combo, ghi `mistakeMap`, chế độ challenge trừ mạng như cũ. Test hồi quy: `packages/game-engine/src/__tests__/engine.test.ts`, `apps/web/src/stores/__tests__/game-store-parity.test.ts`.
- Bắt phím Space vẫn như cũ. Test hồi quy: `apps/web/src/lib/__tests__/game-input.test.ts`.
- Typing test vẫn chạy như cũ. Test hồi quy: `apps/web/src/stores/__tests__/typing-test-store.test.ts`.
- Các cài đặt khác (ghost, effects, daily goal) vẫn chạy như cũ. Test hồi quy: `settings-ghost.test.ts`, `settings-effects.test.ts`, `settings-daily-goal.test.ts`.

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/error-mode.test.ts`: mới, EM-01..05
- `typing-adventure/apps/web/src/stores/__tests__/settings-error-mode.test.ts`: mới, EM-06 (store)
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-error-mode.test.ts`: mới, EM-06 (route)
- `typing-adventure/apps/web/src/stores/__tests__/game-store-error-mode.test.ts`: mới, EM-07 (store)
- `typing-adventure/apps/web/src/lib/__tests__/game-input.test.ts`: sửa, thêm case EM-07 `shouldCaptureBackspace`
- `typing-adventure/apps/web/src/components/game/__tests__/word-display-error-mode.test.tsx`: mới, EM-07 (hiển thị)
- `typing-adventure/apps/web/src/components/settings/__tests__/ErrorModeField.test.tsx`: mới, EM-07 (UI cài đặt)

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/types.ts`: `ErrorMode`, thêm `errorMode?`, `wrongIndices?` (optional) vào `GameState`
- `typing-adventure/packages/game-engine/src/engine.ts`: `ERROR_MODES`, `processKeypress` theo mode, `processBackspace`, `needsBackspace`; `createInitialState`/`createStateFromCustomText` khởi tạo `errorMode: 'block'`, `wrongIndices: []`
- `typing-adventure/packages/game-engine/src/index.ts`: export type/hàm mới
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: key `errorModeLabel`, `errorModeDesc`, `errorModeBlock`, `errorModeFix1..3`, `errorModeFree`, `errorModeNeedBackspace`
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `errorMode`, `setErrorMode`, `loadFromServer`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: `errorMode: z.enum(ERROR_MODES).optional()`
- `typing-adventure/apps/web/src/stores/game-store.ts`: `errorMode`, `setErrorMode`, gắn vào state khi start/startCustom/reset, `handleBackspace`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: đồng bộ `settings.errorMode` sang game-store, expose `handleBackspace`
- `typing-adventure/apps/web/src/lib/game-input.ts`: `shouldCaptureBackspace`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: keydown Backspace gọi `handleBackspace`
- `typing-adventure/apps/web/src/components/game/Keyboard.tsx`: phím ⌫ trên màn hình gửi `Backspace`, tô sáng ⌫ khi `needsBackspace`
- `typing-adventure/apps/web/src/components/game/WordDisplay.tsx`: `char--wrong` + gợi ý Backspace
- `typing-adventure/apps/web/src/components/settings/ErrorModeField.tsx`: mới, mẫu như `GhostField.tsx` (ChoiceCards, dùng icon có sẵn)
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: thêm `<ErrorModeField />` cạnh `<GhostField />`

## Interface chạm tới
- game-engine:
  - type mới `ErrorMode = 'block' | 'fix1' | 'fix2' | 'fix3' | 'free'`
  - `ERROR_MODES: readonly ErrorMode[]`
  - `processBackspace(state: GameState): GameState`
  - `needsBackspace(state: GameState): boolean`
  - `GameState` thêm `errorMode?: ErrorMode` và `wrongIndices?: number[]`. Hai field để optional nên các chỗ tự dựng `GameState` (`typing-test.ts`, race page) không phải sửa.
  - Chữ ký `processKeypress` giữ nguyên.
- web:
  - `useSettingsStore`: `errorMode` + `setErrorMode`
  - `useGameStore`: `errorMode`, `setErrorMode(mode)` (đổi cả `gameState.errorMode` nếu game chưa bắt đầu), `handleBackspace()`
  - `useGameEngine()` trả thêm `handleBackspace`
  - `shouldCaptureBackspace(input: SpaceCaptureInput)`
  - `PUT /api/users/me/settings` nhận thêm `errorMode`
- Không thêm env, không thêm dependency, không có migration.

## Cách kiểm
Chạy từ `typing-adventure/`:
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run error-mode` và `pnpm --filter @typing-adventure/web exec vitest run error-mode game-input ErrorModeField` phải đỏ vì thiếu hành vi (export chưa có / assertion sai), không phải lỗi cú pháp trong test. Test cũ trong `game-input.test.ts` vẫn xanh.
- Vai implementer: `pnpm test`, `pnpm typecheck` và `pnpm lint` đều xanh (lint 0 error).
- Thủ công (nếu có thời gian): `pnpm dev`, vào Cài đặt chọn "Sửa ở lỗi thứ 2" rồi gõ sai 2 lần: con trỏ dừng, hiện gợi ý; Backspace 2 lần thì gõ tiếp được. Chọn "Bỏ qua lỗi": gõ sai vẫn đi tiếp tới hết bài. Kiểm cả VI và EN.

## Lịch sử
- v1 2026-12-19 18:58: bản đầu.
- 19/12/2026: duyệt
- v2 2026-12-19 19:16: `createInitialState`/`createStateFromCustomText` không thêm field mới (test hình dạng state trong `engine-setup.test.ts`); engine coi thiếu `errorMode` là `block`, thiếu `wrongIndices` là `[]`; game-store gán `errorMode` khi bắt đầu ván.
- v3 2026-12-19 19:21: review L7: bàn phím ảo (mobile) không gửi `keydown` Backspace; `GameEngine.tsx` nhận thêm `input` có `inputType === 'deleteContentBackward'` và giữ một ký tự đệm trong ô input ẩn để phím xoá luôn sinh sự kiện.
- v4 2026-12-19 19:25: review L7 vòng 2: bàn phím trên màn hình (`Keyboard.tsx`) gửi `Backspace` khi bấm ⌫ và chỉ tô sáng ⌫ khi `needsBackspace`; `GameEngine.tsx` chuyển `Backspace` từ `handleKeyClick` sang `handleBackspace`. Thêm `Keyboard.tsx` vào File thay đổi.
