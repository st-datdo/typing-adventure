# Plan: Bài kiểm tra chuẩn theo cấp độ + chứng chỉ in/PDF có tên trẻ (TC)

Trạng thái: draft
Lesson/PR: Hub task 4e27e42b (đề xuất "Tìm hiểu thị trường") · BACKLOG: không

## Mục tiêu
- Trẻ nhóm `big` mở trang `/typing-test`, chọn cấp (Dễ/Vừa/Khó), gõ một đoạn văn **cố định** theo cấp trong **60 giây**, không có gợi ý ngón tay/bàn phím ảo. Kết quả chấm **net WPM + độ chính xác** theo công thức rõ ràng trong `game-engine`, nên các lần test so sánh được với nhau.
- Đạt ngưỡng thì được hạng Đồng/Bạc/Vàng. Hạng cao nhất mỗi cấp lưu riêng (localStorage `typingAdventure_typingTest`), tách khỏi lịch sử chơi/kỷ lục.
- Trang `/typing-test/certificate?level=<level>` hiển thị chứng chỉ (tên, avatar emoji, ngày, cấp, net WPM, độ chính xác, hạng) theo ngôn ngữ đang chọn (vi/en). Nút "In / Lưu PDF" gọi `window.print()`; CSS `@media print` chỉ in tấm chứng chỉ. Không thêm dependency.
- Cố ý không làm (đánh giá lại đề xuất, xem `## Ngoài phạm vi`): lưu kết quả lên server/Prisma, link chia sẻ có mã xác thực, chứng chỉ cho giáo viên tuỳ chỉnh, thêm `'test'` vào `GameMode`.

Thiết kế engine (`packages/game-engine/src/typing-test.ts`, pure, không random/timer):
- `TYPING_TEST_SECONDS = 60`, `TYPING_TEST_MIN_ACCURACY = 90`.
- `TYPING_TEST_PASSAGES: Record<Level, string>`: 3 đoạn viết sẵn, chỉ `[a-z ]`, một dấu cách giữa các từ, mỗi đoạn ≥ 500 ký tự (dư cho 100 WPM trong 60s); từ dựng từ kho `WORDS[level]` + từ thường gặp cùng độ dài.
- `createTypingTest(level): GameState`: text = đoạn của cấp, `gameMode: 'timeAttack'`, `timeAttackDuration = timeRemaining = 60`, các trường khác như `createStateFromCustomText`. Gõ dùng lại `processKeypress` (gõ sai không tiến; hết đoạn thì `isFinished`).
- `scoreTypingTest(state, elapsedSeconds): TypingTestScore` với `seconds = min(elapsed, 60)`, `errors = total − correct`, `netWpm = round(max(0, correct − errors) / 5 / (seconds / 60))` (0 nếu `seconds ≤ 0`), `accuracy = total > 0 ? round(correct / total × 100) : 0`.
- `TYPING_TEST_TIERS` (net WPM tối thiểu, bám `STAR_THRESHOLDS`: Vàng = mốc 3 sao): easy 10/15/20, medium 8/12/15, hard 5/8/10 (đồng/bạc/vàng). `getTypingTestTier(level, netWpm, accuracy): TestTier | null` (null khi accuracy < 90 hoặc dưới mốc đồng).
- `recordTypingTestBest(bests, level, entry)`: trả object mới; giữ bản hạng cao hơn, cùng hạng thì net WPM cao hơn; bỏ qua entry hạng null; không đụng cấp khác.
- `canTakeTypingTest(age)`: `true` chỉ khi `AGE_PROFILES[age].showSpeedStats` (nhóm `big`); `little`, `kid`, `null` → `false` (nhóm kid cố ý ẩn số tốc độ).

## Requirements

| ID | EARS | Test |
|---|---|---|
| TC-01 | WHEN gọi `createTypingTest(level)` THE SYSTEM SHALL trả `GameState` có `text === TYPING_TEST_PASSAGES[level]` (gọi 2 lần giống hệt nhau, 3 cấp khác nhau), text chỉ khớp `/^[a-z]+( [a-z]+)*$/`, dài ≥ 500 ký tự, `timeRemaining === 60`, `currentIndex === 0` | `typing-adventure/packages/game-engine/src/__tests__/typing-test.test.ts` |
| TC-02 | WHEN chấm `scoreTypingTest(state, elapsed)` THE SYSTEM SHALL trả `netWpm = round(max(0, correct − errors)/5/(min(elapsed,60)/60))` và `accuracy = round(correct/total×100)` (vd correct 110, total 120, 60s → netWpm 20, accuracy 92; elapsed 90 tính như 60; errors > correct → netWpm 0); IF total = 0 hoặc elapsed ≤ 0 THEN netWpm 0 (total = 0 → accuracy 0) | `typing-test.test.ts` |
| TC-03 | WHEN gọi `getTypingTestTier(level, netWpm, accuracy)` THE SYSTEM SHALL trả `'bronze'|'silver'|'gold'` theo `TYPING_TEST_TIERS` (đúng mốc là đạt, vd easy 20/90 → gold, 19/100 → silver, hard 5/90 → bronze); IF accuracy < 90 hoặc netWpm dưới mốc đồng THEN trả `null` | `typing-test.test.ts` |
| TC-04 | WHEN gọi `recordTypingTestBest(bests, level, entry)` THE SYSTEM SHALL giữ bản hạng cao hơn (cùng hạng: netWpm cao hơn), không hạ hạng, bỏ qua entry hạng `null`, giữ nguyên cấp khác và không sửa object đầu vào | `typing-test.test.ts` |
| TC-05 | WHEN gọi `canTakeTypingTest(age)` THE SYSTEM SHALL trả `true` cho `'big'` và `false` cho `'kid'`, `'little'`, `null` | `typing-test.test.ts` |
| TC-06 | WHEN store `useTypingTestStore` kết thúc một bài test (`start(level)` → gõ → `finish(now)`) THE SYSTEM SHALL đặt `result` = `scoreTypingTest` + hạng, cập nhật `bests[level]` qua `recordTypingTestBest`, ghi vào key localStorage `typingAdventure_typingTest`, và `useRecordsStore` giữ nguyên `history`/`records` | `typing-adventure/apps/web/src/stores/__tests__/typing-test-store.test.ts` |
| TC-07 | WHEN render `CertificateView` với tên, avatar, ngày, cấp, netWpm, accuracy, hạng THE SYSTEM SHALL xuất HTML chứa đủ các giá trị đó và tiêu đề/nhãn hạng theo `lang` (`vi` và `en` khác nhau, lấy từ `@typing-adventure/i18n`), tên rỗng → dùng nhãn mặc định; IF không có bản ghi (`best` null) THEN chỉ hiện thông báo chưa có chứng chỉ, không có nút in | `typing-adventure/apps/web/src/components/typing-test/__tests__/Certificate.test.tsx` |

## Ngoài phạm vi
- Lưu kết quả test lên Postgres (model Prisma + migration + API `/api/typing-tests`) và đồng bộ khi đăng nhập: chứng chỉ chỉ nằm trên máy đang dùng. Làm sau nếu cần.
- Link chia sẻ có mã xác thực công khai cho phụ huynh/giáo viên; chứng chỉ tuỳ chỉnh cho giáo viên/lớp.
- Thư viện PDF (jsPDF…): dùng hộp thoại in của trình duyệt (chọn "Save as PDF").
- Thêm `'test'` vào `GameMode`, sửa `/api/sessions`, `HistoryEntry`, achievements, leaderboard, `isModeAllowed`.
- Bài test 2–5 phút, chọn thời lượng, bài test tiếng Việt có dấu, chống gian lận phía server.
- Bài test cho nhóm `kid`/`little`; e2e Playwright cho trang mới (chỉ smoke tay).

## Hành vi không đổi
- `createInitialState`, `processKeypress`, `calculateResult`, `calculateStars`, `STAR_THRESHOLDS`, `AGE_PROFILES` — test hồi quy: `typing-adventure/packages/game-engine/src/__tests__/engine.test.ts`, `scoring.test.ts`, toàn bộ test engine.
- Lịch sử chơi, kỷ lục, achievements, luồng `/` (GameEngine, CelebrationModal) và `/api/sessions` — test hồi quy: `typing-adventure/apps/web/src/stores/__tests__/game-store-parity.test.ts`, `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`, `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-plausibility.test.ts`.
- SideNav giữ các link hiện có; link mới chỉ hiện khi `canTakeTypingTest(ageGroup)`.

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/typing-test.test.ts`: thêm, TC-01..TC-05 (nạp module bằng `vi.resetModules()` + `await import()` theo rule game-engine vì có bảng dữ liệu cấp module).
- `typing-adventure/apps/web/src/stores/__tests__/typing-test-store.test.ts`: thêm, TC-06 (stub `localStorage` trong env node).
- `typing-adventure/apps/web/src/components/typing-test/__tests__/Certificate.test.tsx`: thêm, TC-07 (`renderToStaticMarkup`).

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/typing-test.ts`: thêm, hằng số + `createTypingTest`, `scoreTypingTest`, `getTypingTestTier`, `recordTypingTestBest`, `canTakeTypingTest`, type `TestTier`, `TypingTestScore`, `TypingTestBest`, `TypingTestBests`.
- `typing-adventure/packages/game-engine/src/index.ts`: export các mục trên.
- `typing-adventure/packages/i18n/src/vi.ts`: thêm key `tt*` (tiêu đề trang, chọn cấp, đồng hồ, kết quả, hạng Đồng/Bạc/Vàng, chứng chỉ, nút in, chưa có chứng chỉ, tên mặc định, link SideNav).
- `typing-adventure/packages/i18n/src/en.ts`: cùng các key tiếng Anh.
- `typing-adventure/apps/web/src/stores/typing-test-store.ts`: thêm, zustand `persist` (key `typingAdventure_typingTest`, `partialize` chỉ `bests`), state chạy (`gameState`, `result`), action `start`, `keypress`, `setStartTime`, `finish`, gọi hàm engine, không gọi records-store.
- `typing-adventure/apps/web/src/components/typing-test/TypingTest.tsx`: thêm, chọn cấp, `WordDisplay` tái dùng, đồng hồ 60s (`setInterval` → `finish`), bắt phím `keydown` (dùng `shouldCaptureSpace` từ `lib/game-input.ts`), không render `HandGuide`/`Keyboard`, màn kết quả + link chứng chỉ.
- `typing-adventure/apps/web/src/components/typing-test/Certificate.tsx`: thêm, `CertificateView` thuần (props) + wrapper đọc store/settings, nút `window.print()`.
- `typing-adventure/apps/web/src/app/typing-test/page.tsx`: thêm, chờ hydrate settings, chặn khi `!canTakeTypingTest(ageGroup)`, render `TypingTest`.
- `typing-adventure/apps/web/src/app/typing-test/certificate/page.tsx`: thêm, đọc `?level=` (sai → `easy`), render `Certificate`.
- `typing-adventure/apps/web/src/styles/certificate.css`: thêm, style chứng chỉ + `@media print` (ẩn mọi thứ trừ `.certificate`, khổ A4 ngang).
- `typing-adventure/apps/web/src/styles/globals.css`: thêm `@import './certificate.css'`.
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: thêm link `/typing-test` vào nhóm "navMore".
- `docs/plans/typing-test-certificate.md`: plan này (Hub ghi sau khi duyệt).

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`: `TYPING_TEST_SECONDS`, `TYPING_TEST_MIN_ACCURACY`, `TYPING_TEST_PASSAGES`, `TYPING_TEST_TIERS`, `createTypingTest`, `scoreTypingTest`, `getTypingTestTier`, `recordTypingTestBest`, `canTakeTypingTest`, type `TestTier`, `TypingTestScore`, `TypingTestBest`, `TypingTestBests`. Không đổi type public hiện có.
- Route trang mới: `/typing-test`, `/typing-test/certificate?level=easy|medium|hard`. Không có route API mới.
- localStorage key mới `typingAdventure_typingTest`. `TranslationKey` thêm các key `tt*`.
- Env / dependency mới: không.

## Cách kiểm
```bash
cd typing-adventure
pnpm --filter @typing-adventure/game-engine exec vitest run typing-test   # TC-01..05
pnpm --filter @typing-adventure/web exec vitest run typing-test-store Certificate   # TC-06, TC-07
pnpm test && pnpm typecheck && pnpm lint   # toàn bộ xanh, lint 0 error
bash ../scripts/ci/check-tdd-commits.sh origin/main HEAD   # feat: không chạm file test
```
- Vai test-writer: các lệnh trên đỏ vì thiếu module `../typing-test` / `../typing-test-store` / `../Certificate` (lỗi import), commit `test(typing-test): TC-01..TC-07` kèm file plan.
- Vai implementer: xanh hết, commit `feat(typing-test): …`.
- Smoke tay (nếu có DB/dev server): `pnpm dev` → chọn nhóm `big` → SideNav "Bài kiểm tra" → gõ 60s → thấy hạng → mở chứng chỉ → "In / Lưu PDF" mở hộp thoại in, bản xem trước chỉ có tấm chứng chỉ.

## Lịch sử
- v1 2026-12-11 15:32: bản đầu.
- 11/12/2026: duyệt
