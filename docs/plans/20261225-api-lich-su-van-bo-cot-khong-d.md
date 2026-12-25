# API lịch sử ván: bỏ cột không dùng và sửa lệch giới hạn khiến đăng nhập chỉ nạp 50 trong 100 ván

## File thay đổi

- `docs/plans/20261225-lich-su-du-100-van.md`
- `typing-adventure/apps/web/src/lib/session-history.ts`
- `typing-adventure/apps/web/src/lib/records-sync.ts`
- `typing-adventure/apps/web/src/lib/__tests__/records-sync.test.ts`
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-history.test.ts`
- `typing-adventure/apps/web/src/lib/api/sessions.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Người có 120 ván đăng nhập thì store có đúng 100 ván gần nhất, mới nhất đứng đầu, đủ các trường của HistoryEntry. | records-sync.test.ts: stub fetch để chuyển request /api/sessions vào hàm GET thật của route, prisma giả có 120 ván và tôn trọng skip/take/orderBy/select; stats trả dữ liệu mẫu. Gọi syncRecordsOnLogin() rồi kiểm history.length = 100, phần tử đầu là ván mới nhất, phần tử cuối là ván mới thứ 100, và time bằng timeSeconds. |
| AC-02 | GET /api/sessions chỉ trả 10 trường createdAt, level, wpm, cps, accuracy, timeSeconds, wordCount, score, stars, maxCombo; không có mistakeMap, textContent, userId. | sessions-history.test.ts: prisma giả áp dụng select lên dòng đầy đủ; so khớp chính xác tập khoá của mỗi phần tử data và kiểm where vẫn là userId của người đang đăng nhập. |
| AC-03 | API nhận limit=100 và trả meta.limit = 100; limit=101 trả 400. Client xin đúng HISTORY_LIMIT, cùng hằng số với giới hạn của API và của store. | sessions-history.test.ts kiểm limit=100 và limit=101; records-sync.test.ts kiểm URL được gọi có page=1&limit=100. Đọc code: route, records-sync và records-store đều import HISTORY_LIMIT, không còn số 50 hay 100 viết riêng. |
| AC-04 | page hoặc limit không hợp lệ (abc, 0, -1, 1.5) trả 400 với success: false và không truy vấn DB; không truyền tham số thì dùng page=1, limit=20. | sessions-history.test.ts: it.each các giá trị sai cho cả page và limit, kiểm status 400 và findMany/count không được gọi; một test không tham số kiểm meta page=1, limit=20. |
| AC-05 | POST /api/sessions thành công chỉ trả { id } trong data, vẫn lưu ván và cập nhật kỷ lục như cũ. | sessions-history.test.ts kiểm data bằng đúng { id: 's1' }; các test cũ sessions-plausibility và sessions-day-streak vẫn đạt mà không phải sửa. |
| AC-06 | Khi tải thống kê lỗi thì dữ liệu trên máy giữ nguyên, như hành vi hiện tại. | records-sync.test.ts: store có sẵn lịch sử, stats trả success: false, gọi syncRecordsOnLogin() rồi kiểm records và history không đổi. |
| AC-07 | Kiểu trả về của getHistory chỉ có 10 trường API gửi, createdAt là string; kiểu của saveSession là { id: string }. | Đọc lib/api/sessions.ts và lib/session-history.ts, xác nhận SessionHistoryItem suy ra từ sessionHistorySelect; pnpm typecheck đạt. |

## Vấn đề

Khi đăng nhập, GameEngine gọi getHistory(1, 100), nhưng GET /api/sessions chặn limit ở 50 mà không báo. Kết quả này thay toàn bộ lịch sử trên máy, vốn giữ tối đa 100 ván, nên bé chỉ còn 50 ván gần nhất. API lại trả nguyên dòng, gồm mistakeMap và textContent, dù client chỉ đọc 10 trường số liệu. POST cũng gửi lại cả session và records, trong khi màn gõ chỉ xem success.

## Cách làm

Đã xác nhận trong code: GET /api/sessions có `Math.min(50, ...)`, GameEngine gọi `getHistory(1, 100)`, records-store giữ MAX_HISTORY = 100. `parseInt('abc')` ra NaN rồi rơi vào lỗi 500.

0. Viết `docs/plans/20261225-lich-su-du-100-van.md` theo `_template.md`, đặt trạng thái approved. Commit test trước (`test:`), rồi commit code (`fix:`), commit code không sửa file test. Không thêm comment vào code.

1. Tạo `lib/session-history.ts`, dùng chung cho server và client nên chỉ được `import type` từ `@typing-adventure/db`:
- `HISTORY_LIMIT = 100`.
- `sessionHistorySelect` (`as const`) gồm đúng 10 trường: createdAt, level, wpm, cps, accuracy, timeSeconds, wordCount, score, stars, maxCombo.
- type `SessionHistoryItem`, suy ra từ `Pick<GameSession, keyof typeof sessionHistorySelect>` nhưng `createdAt` là `string` (vì đã qua JSON).
- hàm thuần `toHistoryEntry(item): HistoryEntry`, chuyển nguyên phép map đang nằm trong GameEngine (timeSeconds thành time, createdAt thành date dạng ISO).

2. `api/sessions/route.ts`, GET:
- Validate query bằng Zod `safeParse` theo mẫu của `api/admin/users/route.ts`: page `z.coerce.number().int().min(1).default(1)`; limit `z.coerce.number().int().min(1).max(HISTORY_LIMIT).default(20)`. Sai thì trả `err(parsed.error.errors[0].message)` (400).
- limit lớn hơn 100 cũng trả 400, không cắt ngầm.
- findMany dùng `select: sessionHistorySelect`; giữ nguyên where theo user.id, orderBy createdAt desc và meta total/page/limit.

3. Cùng file, POST: chỉ trả `ok({ id: session.id })`. Thêm `select: { id: true }` cho `gameSession.create` và `userRecord.upsert`. Không đổi validate, rate limit, chống gian lận hay cách tính kỷ lục.

4. `lib/api/sessions.ts`: `saveSession` trả `apiClient<{ id: string }>`; `getHistory` trả `apiClient<SessionHistoryItem[]>`; bỏ import `GameSession`. Tìm mọi nơi gọi `saveSession`/`getHistory` để chắc không nơi nào đọc trường đã bỏ.

5. `stores/records-store.ts`: bỏ `MAX_HISTORY` cục bộ, dùng `HISTORY_LIMIT`. Không đổi logic khác.

6. Tạo

## Cách kiểm thử

Chạy trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/web exec vitest run sessions records` — test mới và test cũ đều đạt.
2. `pnpm test`, `pnpm typecheck`, `pnpm lint` — không có lỗi.
3. `pnpm --filter @typing-adventure/web test:e2e achievements-sync` — luồng đăng nhập và lưu ván vẫn đạt.
4. Nếu có DB local: đăng nhập bằng tài khoản có trên 100 ván, mở tab Network xem `/api/sessions?page=1&limit=100` trả 100 phần tử, không có mistakeMap/textContent/userId; `typingAdventure_records` trong localStorage có 100 ván. Mở `/api/sessions?limit=abc` thấy lỗi 400.

## Rủi ro

- GameEngine.tsx đang được nhiều phiếu sửa (224f7cdb, 2712f854, 84760bba, c300e66a), nên phiếu này xếp sau và chỉ sửa khối đăng nhập cùng import.
- limit trên 100 hoặc page dưới 1 trước đây được tự chỉnh, nay trả 400. Client trong repo chỉ xin tối đa 100 nên không bị ảnh hưởng.
- POST không còn trả session và records; nơi gọi nào còn đọc các trường này sẽ bị typecheck bắt.
- session-history.ts được client import: nếu import giá trị thay vì `import type` từ gói db thì Prisma có thể lọt vào bundle trình duyệt.
- Ngoài phạm vi: tải lịch sử lỗi trong khi thống kê thành công vẫn thay lịch sử trên máy bằng mảng rỗng, như hiện nay.
