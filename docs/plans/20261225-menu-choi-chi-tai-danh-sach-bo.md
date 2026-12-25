# Menu chơi: chỉ tải danh sách bộ từ khi mở menu và không kéo theo toàn bộ từ của mọi bộ

## File thay đổi

- `docs/plans/20261225-menu-tai-bo-tu-khi-mo.md`
- `typing-adventure/apps/web/src/app/api/wordpacks/route.ts`
- `typing-adventure/apps/web/src/app/api/wordpacks/__tests__/wordpacks-summary.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/wordpacks-summary.int.test.ts`
- `typing-adventure/apps/web/src/lib/api/wordpacks.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/lib/word-pack-loader.ts`
- `typing-adventure/apps/web/src/lib/__tests__/word-pack-loader.test.ts`
- `typing-adventure/apps/web/src/hooks/useWordPackMenu.ts`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/layout/WordPackField.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/WordPackField.test.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/word-pack-menu.spec.ts`
- `typing-adventure/apps/web/e2e/lesson-word-pack.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Vào màn gõ mà chưa mở menu thì không có request nào tới /api/wordpacks. | e2e word-pack-menu.spec.ts: page.route đếm request **/api/wordpacks**, vào '/', đợi .word-display và mạng yên, số đếm bằng 0. |
| AC-02 | Mở menu lần đầu gửi đúng một request danh sách (view=summary); đóng rồi mở lại không gửi thêm. Nếu lần đầu lỗi thì lần mở sau thử lại. | e2e đếm request qua mở, đóng, mở lại: vẫn là 1. Unit word-pack-loader.test.ts: hai load() song song chỉ gọi fetchList một lần; sau thất bại, load() gọi lại. |
| AC-03 | GET /api/wordpacks?view=summary trả mỗi bộ có id, name, wordCount đúng với số từ trong DB, không có khoá words, giữ thứ tự và meta phân trang; câu findMany không select words. | Unit wordpacks-summary.test.ts với prisma mock: kiểm select, thứ tự, meta, danh sách rỗng, view sai trả 400. Integration wordpacks-summary.int.test.ts trên DB thật: tạo bộ có số từ biết trước, so wordCount và kiểm không có words. |
| AC-04 | Chọn một bộ thì chỉ gửi một request GET /api/wordpacks/<id> của bộ đó, và ván mới chỉ gồm các từ của bộ ấy. | e2e: mock danh sách 2 bộ và chi tiết từng bộ với từ riêng; chọn bộ A, kiểm chỉ có request của A và mọi từ trong .word-display thuộc bộ A. |
| AC-05 | Tải từ thất bại (lỗi mạng, 500, hoặc words rỗng) thì ô chọn quay về bộ đang dùng, ván hiện tại giữ nguyên văn bản, và menu hiện thông báo wordPackLoadFailed theo ngôn ngữ đang chọn. | e2e: mock chi tiết trả 500, so văn bản .word-display trước và sau, kiểm giá trị #nav-pack và dòng role=status. Unit: pick() trả failed với success=false và với words=[]. |
| AC-06 | Phản hồi đến muộn không ghi đè lựa chọn mới: chọn A rồi B hoặc Mặc định khi A chưa về thì kết quả cuối là lựa chọn sau; nếu bé đã đóng menu và gõ tiếp trước khi từ về thì ván đang gõ không bị khởi động lại. | Unit: pick(A) rồi pick(B)/cancel() với promise điều khiển tay, A trả stale; các ca của hasTypedSince. e2e: trì hoãn phản hồi A, đóng menu, gõ vài phím, thả phản hồi, tiến độ đã gõ còn nguyên. |
| AC-07 | GET /api/wordpacks không có tham số view vẫn trả đủ words và wordCount như trước, nên trang admin Word Packs xem trước và sửa được danh sách từ. | Unit và integration: GET ?page=1&limit=20 có words và wordCount bằng words.length. Kiểm diff: admin/words/page.tsx không đổi. Nếu có tài khoản admin local, mở /admin/words, bấm xem trước và sửa. |

## Vấn đề

SideNav gọi getWordPacks() ngay khi màn gõ được dựng, dù menu đang đóng. Lệnh này xin limit=100 và API trả kèm mảng words của từng bộ (mỗi bộ tối đa 500 từ), nên trường hợp xấu nhất là khoảng 50.000 từ mỗi lần vào trang. Ô chọn chỉ hiện tên và wordCount; words chỉ cần cho đúng một bộ được chọn.

## Cách làm

Bối cảnh: SideNav gọi getWordPacks() lúc mount; GET /api/wordpacks trả cả `words`. Route GET /api/wordpacks/[id] đã có và trả đủ `words`, dùng lại, không cần sửa. Phiếu 3af7c674 đang tách WordPackField.tsx khỏi SideNav và sửa GameEngine: làm SAU phiếu đó, đọc code mới nhất và giữ nguyên hành vi của nó (chế độ bài học không lấy từ của gói).

0. Viết docs/plans/20261225-menu-tai-bo-tu-khi-mo.md theo _template.md, trạng thái approved. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. API `apps/web/src/app/api/wordpacks/route.ts`: thêm vào querySchema `view: z.enum(['full','summary']).default('full')`. Mặc định `full` giữ y nguyên response cũ, nên trang admin không phải sửa. Với `summary`:
 - findMany cùng where/orderBy/skip/take, select id, name, level, category, isDefault (KHÔNG select words).
 - Lấy số từ ngay trong DB: `prisma.$queryRaw` với `Prisma.sql`/`Prisma.join`: `SELECT id, cardinality(words) AS "wordCount" FROM "WordPack" WHERE id IN (...)`; bỏ qua truy vấn này khi danh sách id rỗng. Ghép theo id, giữ thứ tự của findMany, thiếu thì 0. Xem lib/leaderboard-query.ts để theo kiểu raw SQL sẵn có; không ghi cứng tên schema (worktree dùng schema wt_*).
 - Vẫn trả ok(data, { total, page, limit }) và nằm trong try/catch hiện có.

2. `lib/api/wordpacks.ts`: bỏ `words` khỏi WordPackSummary; getWordPacks() thêm `view=summary` (giữ limit=100). Thêm `WordPackDetail` và `getWordPack(id)` gọi `/api/wordpacks/${encodeURIComponent(id)}`. Export ở lib/api/index.ts.

3. `lib/word-pack-loader.ts` (thuần, inject hàm gọi API để test bằng Vitest môi trường node, không có jsdom):
 - `createWordPackListLoader(fetchList)`: load() dùng chung một promise khi đang chạy hoặc đã thành công; thất bại (success=false hoặc thiếu data) thì xoá promise để lần mở menu sau thử lại.
 - `createWordPackPicker(fetchPack)`: pick(id) trả `{status:'loaded', words}` | `{status:'failed'}` | `{status:'stale'}`; cancel() làm lượt đang chờ thành stale. Lần chọn

## Cách kiểm thử

Chạy trong typing-adventure/:
- pnpm typecheck; pnpm lint; pnpm test
- pnpm --filter @typing-adventure/web test:integration (cần DB local, schema wt_*)
- set -a && . ../.wt-env && set +a, rồi pnpm --filter @typing-adventure/web test:e2e word-pack-menu lesson-word-pack kr-sidenav
Kiểm tay: mở DevTools tab Network, vào '/', không có request wordpacks; mở menu thấy một request view=summary không có words; chọn một bộ thấy một request /api/wordpacks/<id>.

## Rủi ro

- Trùng file với nhiều phiếu đang chạy: SideNav.tsx (224f7cdb, 7a74aec6, 3af7c674), vi.ts/en.ts (nhiều phiếu). Phải rebase trên code mới nhất; WordPackField.tsx do phiếu 3af7c674 tạo nên hình dạng có thể khác mô tả.
- Chọn bộ từ nay là bất đồng bộ: dễ dính closure cũ và phản hồi về sai thứ tự; đã có tiêu chí riêng.
- Raw SQL cardinality(words) chỉ được kiểm thật ở integration test; unit test với mock không bắt được lỗi SQL.
- Ô bộ từ xuất hiện sau khi danh sách về nên phần dưới menu có thể xê dịch nhẹ ở lần mở đầu.
- Danh sách được giữ tới khi rời màn gõ: bộ admin vừa thêm chỉ hiện sau khi vào lại trang; bộ vừa bị xoá sẽ rơi vào nhánh tải lỗi.
- Menu vẫn chỉ lấy tối đa 100 bộ như hiện nay, ngoài phạm vi phiếu.
