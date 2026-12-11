# Plan: Bản đồ phiêu lưu mở khoá dần từng phím (AM)

Trạng thái: draft
Lesson/PR: L6 TDD · Hub task 47866244

## Mục tiêu
- Thêm trang `/adventure`: bản đồ 5 vùng (Bãi biển = hàng giữa, Rừng = hàng trên, Núi = hàng dưới, Lâu đài = hàng số, Bầu trời = Shift + dấu câu), mỗi vùng vài màn, mỗi màn thêm 1–3 phím mới. Màn sau chỉ mở khi màn trước đạt ≥ 2 sao (hệ sao có sẵn `calculateStars`, level `easy`: 2 sao ≈ chính xác ≥ 85% hoặc WPM ≥ 14). Màn cuối mỗi vùng là đoạn truyện ngắn để gõ.
- Dữ liệu màn, hàm sinh từ chỉ dùng phím đã mở, luật mở khoá: thuần TS trong `packages/game-engine` (random được inject, không gọi `Math.random` trong logic mới).
- Tiến độ (sao tốt nhất mỗi màn) lưu localStorage cho khách, và đi chung blob `ChildProgress` đã đồng bộ DB (`/api/users/me/progress`) cho người đăng nhập, nên không cần migration Prisma.
- Truyện song ngữ: đoạn gõ là tiếng Anh không dấu (bàn phím chưa có bộ gõ tiếng Việt, gõ dấu Telex sẽ phá luật “chỉ dùng phím đã mở”); tiêu đề và lời dẫn truyện nằm trong i18n `vi`/`en`.

## Requirements
| ID | EARS | Test |
|---|---|---|
| AM-01 | WHEN `CAMPAIGN` được nạp THE SYSTEM SHALL có ≥ 5 chương, mỗi màn có `keys` chứa trọn `keys` của màn trước và `newKeys ⊆ keys`, tổng `keys` màn cuối phủ đủ `a–z`, `0–9`, `A–Z`, `. , ! ?`, và màn cuối mỗi chương là màn truyện có `story` chỉ gồm ký tự trong `keys` + dấu cách. | `packages/game-engine/src/__tests__/campaign.test.ts`, `campaign-import.test.ts` |
| AM-02 | WHEN gọi `generateCampaignWords(stage, count, random)` với màn luyện phím THE SYSTEM SHALL trả đúng `count` từ không rỗng, mọi ký tự thuộc `stage.keys`, ≥ `ceil(count/2)` từ chứa ít nhất một ký tự của `stage.newKeys`, và cùng dãy `random` cho cùng kết quả. | `campaign.test.ts` |
| AM-03 | WHEN gọi `createCampaignState(stageId, wordCount, random)` THE SYSTEM SHALL trả `GameState` có `gameMode: 'lesson'`, `level: 'easy'`, `text` bằng đúng `story` với màn truyện (hoặc các từ sinh ở AM-02 nối bằng dấu cách với màn luyện), và `wordBoundaries` khớp `text`; IF `stageId` không tồn tại THEN dùng màn đầu tiên. | `campaign.test.ts` |
| AM-04 | WHEN gọi `getCampaignViews(progress)` THE SYSTEM SHALL đánh `done` cho màn có sao ≥ `CAMPAIGN_UNLOCK_STARS` (=2) nằm trước màn chưa xong đầu tiên, `current` cho màn chưa xong đầu tiên, `locked` cho mọi màn sau nó; progress rỗng → màn 1 `current`, còn lại `locked`. | `campaign.test.ts` |
| AM-05 | WHEN gọi `recordCampaignStars(progress, stageId, stars)` THE SYSTEM SHALL lưu `max(cũ, mới)` làm tròn xuống và kẹp 0–3 cho màn `done`/`current`; IF `stageId` không tồn tại hoặc màn đang `locked` THEN trả lại progress cũ (cùng tham chiếu). | `campaign.test.ts` |
| AM-06 | WHEN `normalizeChildProgress` / `mergeChildProgress` / schema PUT nhận `campaign` THE SYSTEM SHALL giữ sao nguyên 0–3 cho ID màn có thật, bỏ ID lạ, mặc định `{}` khi thiếu, gộp theo max từng màn, và schema PUT vẫn nhận body cũ không có `campaign`. | `packages/game-engine/src/__tests__/child-progress.test.ts`, `apps/web/src/lib/__tests__/progress-schema.test.ts` |
| AM-07 | WHEN `AdventureMap` render với danh sách view THE SYSTEM SHALL hiện một vùng cho mỗi chương với tên chương theo i18n, mỗi màn là một nút có class `adv-stage--done|current|locked`, nút `locked` có `disabled`, và màn truyện hiện tiêu đề truyện theo ngôn ngữ đang chọn. | `apps/web/src/components/adventure/__tests__/adventure-ui.test.tsx` |

## Ngoài phạm vi
- Không xoá chế độ “Bài học” 5 bài cũ (`LESSONS`, `lessonIndex`, dropdown SideNav): vẫn được lưu trong `GameSession`/leaderboard; bản đồ là lối vào mới, chưa thay hẳn. Gỡ chế độ cũ để task sau khi bản đồ đã dùng ổn.
- Không lưu ván chơi trên bản đồ vào `/api/sessions`, không tính vào kỷ lục/huy hiệu/leaderboard (chỉ lưu sao màn). Không thêm huy hiệu mới.
- Không làm kiểu Keybr “sinh từ theo chữ yếu” (thống kê per-key); chỉ ưu tiên phím mới của màn.
- Không thêm `GameMode` mới, không đổi Prisma schema, không gõ tiếng Việt có dấu trong truyện.
- Không minh hoạ/hoạt hình nhân vật kiểu Dance Mat; bản đồ dùng CSS + emoji/biểu tượng sẵn có. Không e2e Playwright.

## Hành vi không đổi
- `createInitialState`, `LESSONS`, `generateLessonWords`, chế độ classic/lesson/timeAttack/challenge giữ nguyên — hồi quy: `packages/game-engine/src/__tests__/engine.test.ts`, `words.test.ts`, `apps/web/src/stores/__tests__/game-store-parity.test.ts`.
- `normalizeChildProgress`/`mergeChildProgress` cho `little`, `games` giữ nguyên; payload cũ không có `campaign` vẫn hợp lệ — hồi quy: `child-progress.test.ts`.
- Trang `/games`, đảo chữ cái của nhóm tuổi nhỏ (`islands.ts`) không đổi — hồi quy: `islands.test.ts`, `games-ui.test.tsx`.
- Nhóm tuổi `little` vẫn không vào được trang dành cho trẻ lớn (`/adventure` chặn giống `/games`).

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/campaign.test.ts`: tạo, AM-01..AM-05.
- `typing-adventure/packages/game-engine/src/__tests__/campaign-import.test.ts`: tạo, AM-01 nạp module bằng `vi.resetModules()` + `await import()` (luật Stryker trong `.claude/rules/game-engine.md`).
- `typing-adventure/packages/game-engine/src/__tests__/child-progress.test.ts`: sửa, thêm ca AM-06 normalize/merge.
- `typing-adventure/apps/web/src/lib/__tests__/progress-schema.test.ts`: tạo, AM-06 schema PUT.
- `typing-adventure/apps/web/src/components/adventure/__tests__/adventure-ui.test.tsx`: tạo, AM-07 (`renderToStaticMarkup` như `games-ui.test.tsx`).

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/campaign.ts`: tạo — `CAMPAIGN_CHAPTERS`, `CAMPAIGN`, `CAMPAIGN_UNLOCK_STARS`, kho từ nhỏ `CAMPAIGN_WORDS` (đủ từ hàng giữa như `dad`, `sad`, `flask`), `generateCampaignWords`, `createCampaignState` (dùng `computeWordBoundaries` + trạng thái gốc của `engine.ts`), `getCampaignViews`, `recordCampaignStars`, `isCampaignStageId`.
- `typing-adventure/packages/game-engine/src/types.ts`: thêm `CampaignChapterId`, `CampaignChapter`, `CampaignStage`, `CampaignProgress`, `CampaignStageStatus`, `CampaignStageView`; thêm `campaign: CampaignProgress` vào `ChildProgress`.
- `typing-adventure/packages/game-engine/src/index.ts`: export API campaign.
- `typing-adventure/packages/game-engine/src/child-progress.ts`: `emptyChildProgress`/`normalizeChildProgress`/`mergeChildProgress` có `campaign`.
- `typing-adventure/apps/web/src/lib/progress-schema.ts`: tạo — chuyển `childProgressSchema`/`putSchema` ra khỏi route (Next không cho route export tên lạ) và thêm `campaign: z.record(z.string().max(32), z.number().int().min(0).max(3)).optional()`.
- `typing-adventure/apps/web/src/app/api/users/me/progress/route.ts`: import schema từ `lib/progress-schema.ts`, logic giữ nguyên.
- `typing-adventure/apps/web/src/stores/campaign-store.ts`: tạo — zustand `persist` localStorage `typingAdventure_campaign` (`stars`, `updatedAt`, `recordStars`, `applySaved`), mẫu `games-store.ts`.
- `typing-adventure/apps/web/src/hooks/useChildProgressSync.ts`: thêm campaign vào `snapshot`/`apply`/`whenHydrated`.
- `typing-adventure/apps/web/src/app/adventure/page.tsx`: tạo — trang, chặn nhóm `little`, gọi `useChildProgressSync` (mẫu `app/games/page.tsx`).
- `typing-adventure/apps/web/src/components/adventure/AdventureHub.tsx`: tạo — đọc store, chuyển giữa bản đồ và màn chơi, ghi sao khi xong.
- `typing-adventure/apps/web/src/components/adventure/AdventureMap.tsx`: tạo — UI bản đồ thuần props (views, lang, onPlay), dùng `Stars` của `components/games`.
- `typing-adventure/apps/web/src/components/adventure/AdventurePlay.tsx`: tạo — ván chơi gọn: `createCampaignState` + `processKeypress` + `calculateResult`, input ẩn như `GameEngine`, tái dùng `WordDisplay`, `Keyboard`; màn hình kết quả có sao + nút “Màn tiếp”.
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: thêm link `/adventure` cạnh `/games`.
- `typing-adventure/apps/web/src/styles/adventure.css`: tạo — style bản đồ/vùng/nút màn.
- `typing-adventure/apps/web/src/styles/globals.css`: `@import './adventure.css'`.
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: key `navAdventure`, `adventureTitle`, tên 5 chương, tiêu đề + lời dẫn 5 truyện, nhãn màn/khoá/phím mới/kết quả.

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`: `CAMPAIGN_CHAPTERS`, `CAMPAIGN`, `CAMPAIGN_UNLOCK_STARS`, `generateCampaignWords(stage, count, random: () => number): string[]`, `createCampaignState(stageId, wordCount, random): GameState`, `getCampaignViews(progress): CampaignStageView[]`, `recordCampaignStars(progress, stageId, stars): CampaignProgress`, `isCampaignStageId(id): boolean` + các type campaign.
- Type public đổi: `ChildProgress` thêm trường bắt buộc `campaign` (đã kiểm: chỉ `child-progress.ts`, `useChildProgressSync.ts`, route progress dựng object này).
- `PUT /api/users/me/progress`: body nhận thêm `data.campaign` (tuỳ chọn); response `GET`/`PUT` có thêm `campaign`. Không env, không dependency mới, không migration.
- Route trang mới `/adventure`. localStorage key mới `typingAdventure_campaign`.

## Cách kiểm
Chạy trong `typing-adventure/`:
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run campaign child-progress` và `pnpm --filter @typing-adventure/web exec vitest run progress-schema adventure-ui` → đỏ vì thiếu module `../campaign`, `@/lib/progress-schema`, `../AdventureMap` và vì `normalizeChildProgress` chưa có `campaign`; các test cũ trong `child-progress.test.ts` vẫn xanh.
- Vai implementer: `pnpm test` xanh hết; `pnpm typecheck` 0 lỗi; `pnpm lint` 0 error; `pnpm build` thành công.
- Tay (`pnpm dev`): vào `/adventure` → màn 1 mở, còn lại khoá; chơi màn 1 đạt ≥ 2 sao → màn 2 mở, F5 vẫn còn (localStorage); đăng nhập → sao lên `ChildProgress.data.campaign` (xem qua GET `/api/users/me/progress`).

## Lịch sử
- v1 2026-12-11 15:32: bản đầu.
- 11/12/2026: duyệt
- 11/12/2026: chấp nhận thêm `typing-adventure/packages/i18n/src/en.ts`
