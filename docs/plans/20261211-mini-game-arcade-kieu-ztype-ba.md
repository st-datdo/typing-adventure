# Plan: Mini-game "Bắn thiên thạch" kiểu ZType

Trạng thái: draft
Lesson/PR: Hub task f0bab151 · BACKLOG: không

Bối cảnh: 4 chế độ chính gõ danh sách từ theo thứ tự. `/games` (GamesHub) đã có 2 mini-game: Bóng bay (một chữ cái rơi) và Từ có hình. Chưa có game nào mà cả một từ di chuyển trên màn hình. Plan thêm mini-game thứ ba vào GamesHub: thiên thạch mang từ rơi xuống, trẻ gõ đúng từ để bắn hạ. Mẫu theo `balloon-game.ts` / `BalloonGame.tsx` sẵn có.

## Mục tiêu
- Có thêm `packages/game-engine/src/meteor-game.ts`, gồm toàn hàm thuần. Luật: khoá mục tiêu theo chữ đầu (chọn thiên thạch thấp nhất), tiến độ gõ từng mục tiêu, gõ sai thì "kẹt súng" (giữ khoá, combo về 0), 3 mạng, 5 đợt. Đợt sau rơi nhanh hơn, có nhiều thiên thạch hơn và từ dài hơn. Từ được lọc theo nhóm phím. Điểm/combo tính bằng `calculateCharScore`, sao 1–3. Random và thời gian truyền vào qua tham số.
- `/games` có thẻ thứ ba "Bắn thiên thạch" (`games-card--meteor`, ảnh `game-meteor.svg`). Màn intro cho chọn nhóm phím (Hàng giữa / Hàng trên / Hàng dưới / Tất cả, lấy từ `LESSONS`). Màn chơi render bằng CSS absolute, cùng cách với BalloonGame. Âm thanh dùng `voice.sound`, Web Speech đọc từ khi khoá mục tiêu (`voice.word`). Sao, kỷ lục và số lần chơi lưu bằng `useGamesStore.recordResult('meteor', …)` và đồng bộ qua `/api/users/me/progress`.

## Requirements
| ID | EARS | Test |
|---|---|---|
| MT-01 | WHEN chưa khoá mục tiêu và trẻ gõ chữ cái là chữ đầu của ≥1 từ trên màn hình THE SYSTEM SHALL khoá thiên thạch có `y` lớn nhất trong số đó (`lockedId`), đặt `typed = 1`, `combo + 1` và cộng `calculateCharScore(combo cũ)` vào `score` | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-02 | IF chữ gõ không phải chữ kế tiếp của từ đang khoá (hoặc không từ nào bắt đầu bằng chữ đó khi chưa khoá) THEN THE SYSTEM SHALL giữ nguyên `lockedId` và `typed`, tăng `misses` thêm 1 và đặt `combo = 0` | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-03 | WHEN gõ đúng chữ cuối của từ đang khoá THE SYSTEM SHALL xoá thiên thạch đó, đặt `lockedId = null` và tăng `destroyed` thêm 1 | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-04 | WHEN một thiên thạch rơi tới `y ≥ 1` sau `tickMeteors` THE SYSTEM SHALL xoá nó, trừ 1 mạng và bỏ khoá nếu nó đang bị khoá; khi `lives` về 0 thì `finished = true`, `won = false` | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-05 | WHEN mọi thiên thạch của đợt `n` đã sinh ra và đã hết khỏi màn hình THE SYSTEM SHALL chuyển sang đợt `n+1`, với `meteorSpeed(n+1) > meteorSpeed(n)` và `meteorWaveSize(n+1) > meteorWaveSize(n)`. Sau đợt `METEOR_WAVES` thì `finished = true`, `won = true`, và `meteorStars` trả 3 (thắng, đủ mạng), 2 (thắng, mất mạng), 1 (thua) | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-06 | WHERE game tạo với tập chữ `letters` THE SYSTEM SHALL chỉ sinh từ gồm toàn chữ trong `letters`, dài không quá `meteorMaxLength(wave)`, và `meteorMaxLength(METEOR_WAVES) > meteorMaxLength(1)` | `packages/game-engine/src/__tests__/meteor-game.test.ts` |
| MT-07 | WHEN GamesHub render hoặc tiến độ được chuẩn hoá THE SYSTEM SHALL hiện thẻ `games-card--meteor` với `<img src="/illustrations/game-meteor.svg" alt="">`, và `normalizeChildProgress` giữ số `meteor` trong `games.best`/`games.plays` | `apps/web/src/components/games/__tests__/games-ui.test.tsx`, `packages/game-engine/src/__tests__/child-progress.test.ts` |

Tên mỗi test bắt đầu bằng ID. Test engine import từ `../index` để mỗi test đỏ riêng vì `… is not a function` / assertion, không đỏ cả file vì lỗi resolve module.

## Ngoài phạm vi
- Thêm `GameMode` mới vào 4 chế độ chính, hoặc ghi session/leaderboard (`/api/sessions`, `/api/leaderboard`). Game nằm trong GamesHub như hai mini-game kia.
- Huy hiệu (`checkAchievements` chạy trên `GameResult` của chế độ chính) và multiplayer.
- Lọc theo "phím yếu" của trẻ (cần dữ liệu `mistakeMap` từ history) và chọn ngón tay muốn luyện. Để task sau.
- Render bằng canvas và particle engine `lib/fx`. Chỉ dùng CSS transform/absolute cùng hiệu ứng `games-pop` sẵn có.
- File giọng đọc thu sẵn (`VOICE_LINE_KEYS`, `scripts/voice-clips.ts`). Câu intro/kết quả đọc bằng Web Speech qua `voice.say` (`clip` để trống).
- Playwright e2e cho game mới; cân chỉnh độ khó sau khi chơi thử thật.

## Hành vi không đổi
- Bóng bay và Từ có hình chạy như cũ. Test hồi quy: `packages/game-engine/src/__tests__/balloon-game.test.ts`, `picture-game.test.ts`, `apps/web/src/components/games/__tests__/games-ui.test.tsx` (KR-05/06/07/10).
- Chuẩn hoá và gộp tiến độ cho `balloon`/`picture` giữ nguyên, khoá lạ (vd `chess`) vẫn bị bỏ. Test hồi quy: `child-progress.test.ts`.
- Thẻ trong hub dùng ảnh tĩnh, không emoji (KR-05). Ảnh mới ≤ 8 KB theo ngân sách của `kr-assets.test.ts`.

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/meteor-game.test.ts`: thêm, MT-01…MT-06.
- `typing-adventure/packages/game-engine/src/__tests__/child-progress.test.ts`: sửa, thêm case MT-07 giữ `meteor`.
- `typing-adventure/apps/web/src/components/games/__tests__/games-ui.test.tsx`: sửa, thêm case MT-07 thẻ meteor.

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/meteor-game.ts`: thêm, logic engine.
- `typing-adventure/packages/game-engine/src/types.ts`: sửa, `MiniGameId` thêm `'meteor'`.
- `typing-adventure/packages/game-engine/src/child-progress.ts`: sửa, `MINI_GAMES` thêm `'meteor'`.
- `typing-adventure/packages/game-engine/src/index.ts`: sửa, export type và hàm/hằng meteor.
- `typing-adventure/apps/web/src/app/api/users/me/progress/route.ts`: sửa, `gameMap` thêm `meteor: count.optional()` (nếu thiếu, zod sẽ âm thầm bỏ khoá này khi đồng bộ).
- `typing-adventure/apps/web/src/components/games/MeteorGame.tsx`: thêm, UI intro/chơi/kết thúc.
- `typing-adventure/apps/web/src/components/games/GamesHub.tsx`: sửa, thêm thẻ và màn `meteor`.
- `typing-adventure/apps/web/src/styles/little-world.css`: sửa, style `.games-card--meteor`, `.games-meteor-*`.
- `typing-adventure/apps/web/public/illustrations/game-meteor.svg`: thêm, ảnh thẻ ≤ 8 KB.
- `typing-adventure/packages/i18n/src/vi.ts`: sửa, key mới.
- `typing-adventure/packages/i18n/src/en.ts`: sửa, cùng key.

File plan `docs/plans/…` do Hub ghi sau khi duyệt sẽ được commit kèm commit `test(...)`.

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`:
  - type `Meteor { id, word, typed, x, y, speed }` và `MeteorGameState { letters, meteors, lockedId, wave, spawnedInWave, lives, destroyed, misses, combo, maxCombo, score, nextId, spawnInMs, elapsedMs, finished, won }`
  - `METEOR_LIVES = 3`, `METEOR_WAVES = 5`, `METEOR_SPAWN_MS`, `METEOR_MAX_ON_SCREEN`
  - `createMeteorGame(letters?: string[]): MeteorGameState`
  - `tickMeteors(state, dtMs, rng): MeteorGameState`: cho rơi, xử lý chạm đất, sinh thiên thạch, chuyển đợt, kết thúc
  - `typeMeteor(state, char): { state; result: 'lock' | 'hit' | 'destroy' | 'miss' | null; meteor: Meteor | null }`
  - `meteorSpeed(wave)`, `meteorWaveSize(wave)`, `meteorMaxLength(wave)`, `pickMeteorWord(letters, wave, onScreen, rng)`, `meteorStars(state): 1 | 2 | 3`
  - Nguồn từ: `WORDS` (mọi level) lọc theo `letters` và độ dài. Khi lọc ra ít hơn 4 từ (vd hàng giữa), ghép chữ ngẫu nhiên từ `letters` bằng `rng`, giống fallback của `generateLessonWords`. Ưu tiên từ có chữ đầu chưa xuất hiện trên màn hình để việc khoá không nhập nhằng.
- `MiniGameId` = `'balloon' | 'picture' | 'meteor'`.
- HTTP: `PUT/GET /api/users/me/progress` nhận thêm khoá tuỳ chọn `games.best.meteor` / `games.plays.meteor`. Không đổi DB (dữ liệu là JSON).
- i18n (vi + en): `gameMeteor`, `gameMeteorDesc`, `gameMeteorIntro`, `gameMeteorResult`, `gameMeteorWave`, `gameMeteorKeys`, `gameMeteorKeysHome`, `gameMeteorKeysTop`, `gameMeteorKeysBottom`, `gameMeteorKeysAll`.
- Env / dependency mới: không.

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/game-engine exec vitest run meteor-game child-progress   # MT-01..07 xanh
pnpm --filter @typing-adventure/web exec vitest run games-ui kr-assets                   # MT-07 + KR-05/16 xanh
pnpm test && pnpm typecheck && pnpm lint                                                 # 0 lỗi
pnpm --filter @typing-adventure/web build
```
- Giai đoạn test-writer: chạy 2 lệnh vitest đầu, mong đợi MT-01…06 đỏ với `TypeError: … is not a function`, MT-07 đỏ do assertion (thiếu `game-meteor.svg` / thiếu `meteor`). Các test cũ vẫn xanh.
- Thủ công: `pnpm dev` → `/games` → "Bắn thiên thạch", chọn "Hàng giữa", chơi qua đợt 1, gõ sai để thấy kẹt súng, để một thiên thạch chạm đất để thấy mất mạng. Kiểm cả VI và EN, và viewport 375px.

## Lịch sử
- v1 2026-12-11 15:32: bản đầu.
- 11/12/2026: duyệt
