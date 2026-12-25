# Trang gói từ của admin nuốt lỗi khi lưu và xoá: từ bị kiểm duyệt chặn thì form đóng, mất nội dung đã nhập

## File thay đổi

- `docs/plans/20261225-loi-luu-goi-tu-admin.md`
- `typing-adventure/apps/web/src/app/admin/words/page.tsx`
- `typing-adventure/apps/web/src/app/api/wordpacks/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/wordpacks/[id]/__tests__/wordpack-update.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/wordpacks-moderation.int.test.ts`
- `typing-adventure/apps/web/src/lib/api/wordpacks.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/lib/api/__tests__/wordpacks.test.ts`
- `typing-adventure/apps/web/src/lib/word-pack-form.ts`
- `typing-adventure/apps/web/src/lib/__tests__/word-pack-form.test.ts`
- `typing-adventure/apps/web/src/styles/admin.css`
- `typing-adventure/apps/web/e2e/admin-word-packs.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi API trả lỗi lúc tạo hoặc sửa gói, form vẫn mở, mọi trường giữ nguyên nội dung đã nhập, thông báo lỗi của API hiện trong form với role="alert", và danh sách không tải lại. | e2e/admin-word-packs.spec.ts: mock POST và PUT trả 400 `1 word(s) rejected by moderation`; kiểm modal còn hiện, giá trị tên và danh sách từ không đổi, alert chứa thông báo, số lần GET /api/wordpacks không tăng. |
| AC-02 | Chỉ khi API trả success là true thì form mới đóng và danh sách tải lại; lưu lại thành công sau một lần lỗi cũng đóng form. | E2E: lần POST đầu trả lỗi, lần hai trả success; sau lần hai modal biến mất và có thêm một lượt GET /api/wordpacks. |
| AC-03 | Khi lưu bị kiểm duyệt từ chối, form liệt kê các từ bị từ chối (tối đa 10 từ, kèm số từ còn lại), không tính từ trùng. | lib/__tests__/word-pack-form.test.ts: fetch giả trả lỗi kiểm duyệt với danh sách `cat, dog1, cat`; kết quả ok là false, có `dog1`, không có `cat`. Thêm ca hơn 10 từ bị từ chối. E2E kiểm `dog1` hiện trong alert. |
| AC-04 | Xoá gói thất bại thì thông báo lỗi hiện trên trang và gói vẫn còn trong bảng; xoá thành công thì danh sách tải lại và không còn thông báo lỗi. | E2E: chấp nhận hộp xác nhận, mock DELETE trả 500 rồi trả success; kiểm alert và hàng của gói sau mỗi lần. |
| AC-05 | Xoá trắng mô tả hoặc nhóm khi sửa rồi lưu thì giá trị trong DB thành null; PUT không gửi hai trường này thì giá trị cũ giữ nguyên. | word-pack-form.test.ts kiểm body PUT có description và category là null. wordpack-update.test.ts (prisma giả) kiểm PUT nhận null và truyền null vào update, còn khi không gửi thì data không có hai trường. Thêm một ca đọc lại từ DB trong wordpacks-moderation.int.test.ts. |
| AC-06 | Trang gói từ không còn gọi apiClient trực tiếp; tải danh sách, tạo, sửa và xoá đều đi qua wrapper trong lib/api/wordpacks.ts. | lib/api/__tests__/wordpacks.test.ts kiểm method, URL và body của từng wrapper với fetch giả; đọc page.tsx xác nhận không còn import apiClient. |
| AC-07 | Trong lúc đang lưu, bấm nền hoặc nút Cancel không đóng form. | E2E: mock POST trả lỗi sau một khoảng trễ, bấm nền và Cancel khi nút hiện `Saving...`; modal vẫn mở và lỗi hiện khi phản hồi về. |

## Vấn đề

handleSave trong trang gói từ không đọc kết quả của apiClient: dù API báo lỗi, form vẫn đóng và danh sách tải lại. API từ chối cả gói khi có từ bị kiểm duyệt chặn, chẳng hạn từ chứa chữ số, và khi quá 500 từ. Lúc đó admin không thấy thông báo và mất danh sách đã nhập. handleDelete cũng bỏ qua lỗi. Ngoài ra, xoá trắng mô tả hoặc nhóm khi sửa gói thì trường được gửi là undefined nên giá trị cũ vẫn còn. Trang gọi thẳng apiClient, trái quy ước dùng wrapper trong lib/api; lib/api/wordpacks.ts hiện chỉ có getWordPacks.

## Cách làm

Làm sau phiếu 0a00dbc1 vì cùng sửa lib/api/wordpacks.ts và lib/api/index.ts. Đọc lại hai file này và GET /api/wordpacks theo bản mới nhất trước khi viết. Trang admin vẫn cần `words` đầy đủ cho xem trước và sửa: nếu GET đã có tham số chọn bản rút gọn/đầy đủ thì wrapper của admin phải xin bản đầy đủ.

0. Viết docs/plans/20261225-loi-luu-goi-tu-admin.md theo _template.md, trạng thái approved. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment trong code, không thêm dependency.

1. lib/api/wordpacks.ts, giữ nguyên getWordPacks. Thêm:
- type `AdminWordPack` (chuyển interface WordPack từ trang sang) và `WordPackInput` { name; description?: string | null; language; level; category?: string | null; words: string[]; isDefault: boolean }.
- `listAdminWordPacks(page, limit)`, `createWordPack(input)` (POST), `updateWordPack(id, input)` (PUT), `deleteWordPack(id)` (DELETE). Tất cả trả ApiResponse qua apiClient. Export trong index.ts.

2. PUT trong api/wordpacks/[id]/route.ts: `description` và `category` của updateSchema thêm `.nullable()` trước `.optional()`. null là xoá giá trị, không gửi là giữ nguyên. Cột DB đã nullable, không cần migration. Không sửa api/wordpacks/route.ts: khi tạo mới, trường trống được bỏ khỏi body như hiện nay.

3. File mới lib/word-pack-form.ts, không có React:
- type `WordPackFormData`, hằng `EMPTY_WORD_PACK_FORM`, `splitWords(text)` tách theo /[,\n\r]+/, trim, lowercase, bỏ rỗng.
- `toWordPackInput(form, editing)`: description/category sau trim mà rỗng thì là null khi sửa, undefined khi tạo.
- `describeRejectedWords(words)`: gọi `moderateWords` từ @typing-adventure/game-engine, bỏ lý do duplicate, trả chuỗi liệt kê tối đa 10 từ bị từ chối và số từ còn lại; không có thì trả null. Không chép luật kiểm duyệt.
- `saveWordPackForm(form, editId)`: gọi createWordPack hoặc updateWordPack, trả `{ ok: true }` hoặc `{ ok: false, error, rejectedWords }`. error lấy từ res.error, dự phòng 'Failed to save word pack'. Server vẫn 

## Cách kiểm thử

Trong typing-adventure/: `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`. Khi có DB của worktree: `pnpm --filter @typing-adventure/web test:integration`. Nạp ../.wt-env rồi chạy `pnpm --filter @typing-adventure/web test:e2e admin-word-packs`. Kiểm tay bằng tài khoản ADMIN tại /admin/words: tạo gói với `cat, dog1` thì form giữ nguyên, báo lỗi và nêu `dog1`; sửa thành `cat, dog` rồi lưu thì form đóng; sửa gói, xoá trắng mô tả và nhóm, lưu, tải lại trang thì hai trường đều trống; nhập 501 từ thì form vẫn mở và báo lỗi.

## Rủi ro

- Phiếu 0a00dbc1 đổi GET /api/wordpacks và wrapper: nếu danh sách không còn kèm words, form sửa có thể mở với danh sách trống. Phải kiểm lại nội dung từ khi mở form sửa trên bản đã gộp.
- PUT nhận thêm null cho description và category; client cũ không gửi null nên không bị ảnh hưởng.
- Thông báo Zod khi quá 500 từ là câu tiếng Anh kỹ thuật (`Array must contain at most 500 element(s)`); chấp nhận vì trang admin đang dùng tiếng Anh.
- E2E cần cookie phiên hợp lệ để qua middleware; thiếu AUTH_SECRET thì test không chạy được. Không bỏ qua test hoặc nới bảo vệ để cho qua.
- Danh sách từ bị từ chối tính ở trình duyệt bằng cùng hàm moderateWords; server vẫn là nơi quyết định việc lưu.
