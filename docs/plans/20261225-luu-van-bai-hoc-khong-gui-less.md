# Lưu ván bài học không gửi lessonIndex, server không biết bé vừa luyện bài nào

## File thay đổi

- `docs/plans/20261225-luu-lesson-index.md`
- `typing-adventure/apps/web/src/lib/session-payload.ts`
- `typing-adventure/apps/web/src/lib/__tests__/session-payload.test.ts`
- `typing-adventure/apps/web/src/lib/api/sessions.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-lesson-index.test.ts`
- `typing-adventure/apps/web/e2e/lesson-index-save.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi đã đăng nhập và gõ xong một ván lesson ở bài khác bài đầu, thân POST /api/sessions có gameMode 'lesson' và lessonIndex đúng bài đang chơi. | E2E lesson-index-save.spec.ts: mock API như achievements-sync.spec.ts, chọn một bài khác bài đầu trong menu, gõ hết, đọc postDataJSON() của POST /api/sessions và so lessonIndex. |
| AC-02 | Ván lesson ở bài đầu tiên gửi lessonIndex bằng 0, khoá không bị bỏ qua. | Unit session-payload.test.ts: state lesson với lessonIndex 0; JSON.parse(JSON.stringify(payload)) có lessonIndex === 0. |
| AC-03 | Ván classic, timeAttack và challenge không có khoá lessonIndex trong dữ liệu gửi đi, kể cả khi gameState.lessonIndex khác 0. | Unit it.each ba mode với gameState.lessonIndex = 3; kiểm 'lessonIndex' in payload là false. |
| AC-04 | Các trường khác của dữ liệu gửi đi (gameMode, level, wpm, cps, accuracy, score, stars, timeSeconds, wordCount, maxCombo, mistakeMap và trường mà phiếu trước đã thêm nếu có) giữ giá trị như trước. | Unit toEqual toàn bộ payload cho một ván classic và một ván lesson; đối chiếu diff của GameEngine.tsx để chắc không rơi trường nào. |
| AC-05 | POST /api/sessions trả 400 và không ghi gì vào DB khi lessonIndex là -1, bằng LESSONS.length hoặc là số lẻ như 1.5. | sessions-lesson-index.test.ts với prisma mock: kiểm status 400, gameSession.create và userRecord.upsert không được gọi. |
| AC-06 | POST /api/sessions lưu đúng lessonIndex 0 và LESSONS.length - 1; ván không gửi lessonIndex vẫn lưu được. | Cùng file test route: kiểm status 200 và data.lessonIndex truyền vào gameSession.create lần lượt là 0, LESSONS.length - 1 và undefined. |

## Vấn đề

Bảng GameSession có cột lessonIndex, API /api/sessions nhận trường này và kiểu SaveSessionData cũng khai báo. Nhưng GameEngine gọi saveSession mà không truyền gameState.lessonIndex. Các ván chế độ lesson lưu từ màn chơi chính vì thế có lessonIndex là null. Trường này là tuỳ chọn nên TypeScript không báo thiếu.

## Cách làm

Đã xác nhận trong code: effect lưu ván ở GameEngine.tsx gọi saveSession không có lessonIndex; schema ở API chỉ là z.number().int().optional(), không chặn khoảng. Cột DB và lệnh create đã có sẵn, không cần migration.

1. Viết docs/plans/20261225-luu-lesson-index.md theo _template.md, đánh dấu approved trước khi sửa code.
2. Commit `test:` trước (unit cho hàm dựng dữ liệu, test route, e2e), rồi mới commit code; commit code không sửa file test.
3. Tạo apps/web/src/lib/session-payload.ts với hàm thuần buildSessionPayload(gameState, result) trả SaveSessionData. Chuyển nguyên các trường đang gửi từ GameEngine sang. Chỉ thêm khoá lessonIndex khi gameState.gameMode === 'lesson', bằng so sánh mode; không kiểm truthy vì bài đầu là 0. Với mode khác, đối tượng không có khoá lessonIndex.
4. Trong lib/api/sessions.ts export kiểu SaveSessionData (giữ lessonIndex tuỳ chọn). Không đổi chữ ký saveSession.
5. GameEngine.tsx: effect lưu ván gọi saveSession(buildSessionPayload(gameState, result)); giữ nguyên điều kiện, dependency, syncStatus và đồng bộ huy hiệu.
6. api/sessions/route.ts: lessonIndex thành z.number().int().min(0).max(LESSONS.length - 1).optional(), import LESSONS từ @typing-adventure/game-engine. Không ghi cứng số bài, vì phiếu Telex đang thêm bài. Vẫn chấp nhận ván lesson thiếu lessonIndex để tab đang mở bản cũ không mất ván.

Phiếu này làm sau phiếu 4193c2de, vốn sửa cùng GameEngine.tsx, route.ts và sessions.ts. Đọc lại code mới nhất trước khi sửa: nếu phiếu đó đã thêm trường (ví dụ cờ luyện tập) vào dữ liệu gửi đi hoặc schema thì giữ nguyên và đưa vào buildSessionPayload. Nếu đã có hàm dựng dữ liệu tương đương thì mở rộng hàm đó, không tạo hàm thứ hai.

Không làm: khôi phục ván cũ, màn xem tiến độ theo bài, sửa schema.prisma. Không thêm comment vào code.

## Cách kiểm thử

Từ typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run session-payload sessions-lesson-index sessions-plausibility sessions-day-streak`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). Chạy `pnpm --filter @typing-adventure/web test:e2e lesson-index-save achievements-sync`. Kiểm tay nếu có DB: đăng nhập, chơi xong một bài học, xem hàng mới nhất trong GameSession có lessonIndex đúng bài; chơi một ván classic thì cột này là null.

## Rủi ro

- Đụng GameEngine.tsx, file mà nhiều phiếu đang chạy cũng sửa: giữ thay đổi chỉ ở effect lưu ván và import để dễ rebase.
- Phiếu 4193c2de có thể đổi dữ liệu gửi đi và schema; phải giữ các trường đó khi chuyển sang hàm chung.
- lessonIndex là vị trí trong mảng LESSONS: nếu sau này chèn hoặc đổi thứ tự bài thì dữ liệu cũ trỏ sai bài. Phiếu này không đổi thứ tự; bài mới nên thêm ở cuối mảng.
- Nếu client có nhiều bài hơn server trong lúc triển khai thì ván ở bài mới bị 400 cho tới khi server cập nhật; web và API triển khai cùng nhau nên khả năng thấp.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-practice.test.ts`
