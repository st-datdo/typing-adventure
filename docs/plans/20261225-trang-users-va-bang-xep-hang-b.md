# Trang Users và Bảng xếp hạng: bỏ lượt gọi API thừa và chặn phản hồi cũ ghi đè kết quả mới

## File thay đổi

- `docs/plans/20261225-bo-goi-api-thua-users-xep-hang.md`
- `typing-adventure/apps/web/src/lib/latest-request.ts`
- `typing-adventure/apps/web/src/lib/__tests__/latest-request.test.ts`
- `typing-adventure/apps/web/src/lib/api/leaderboard.ts`
- `typing-adventure/apps/web/src/lib/api/__tests__/leaderboard.test.ts`
- `typing-adventure/apps/web/src/app/admin/users/page.tsx`
- `typing-adventure/apps/web/src/app/(social)/leaderboard/page.tsx`
- `typing-adventure/apps/web/e2e/list-requests.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | AC-01: Ở trang Users, gõ liền 5 ký tự chỉ gửi một request sau khi ngừng gõ khoảng 300 ms, mang đủ từ khóa. Gõ rồi bấm Search hoặc Enter ngay cũng chỉ gửi một request, không có request thứ hai khi hết thời gian chờ. | e2e/list-requests.spec.ts: chờ tải lần đầu xong, đếm GET /api/admin/users cho ba ca ngừng gõ, Enter, nút Search; chờ thêm ít nhất 600 ms rồi khẳng định đúng 1 request với search đủ 5 ký tự. |
| AC-02 | AC-02: Đang ở trang 3 của Users mà tìm từ khóa mới thì chỉ gửi một request với page=1, và số trang hiển thị về 1. | e2e/list-requests.spec.ts: mock total 100, bấm Next hai lần, nhập từ khóa mới; kiểm danh sách request mới có đúng một phần tử với page=1 và chữ 'Page 1/'. |
| AC-03 | AC-03: Đang ở trang 3 của bảng xếp hạng, đổi chế độ, mức độ hoặc kỳ chỉ gửi một request với offset 0 (không có tham số offset hoặc offset=0). Đổi sang tab bạn bè chỉ gửi một request tới /api/leaderboard/friends và không gọi /api/leaderboard; quay lại tab chung chỉ gửi một request offset 0. | e2e/list-requests.spec.ts: mock phiên đăng nhập và total 100, lặp từng loại bộ lọc từ trang 3, đếm mọi request /api/leaderboard* sau thao tác và kiểm query. |
| AC-04 | AC-04: Phản hồi cũ về sau phản hồi mới không đổi giao diện ở cả hai màn: danh sách vẫn là kết quả mới, không bị xóa trắng. Khi request cũ kết thúc trước, trạng thái tải vẫn giữ cho tới khi request mới xong. | Vitest latest-request.test.ts dùng promise điều khiển tay: hủy request A, chạy B, cho A xong trước hoặc sau B, onResult chỉ nhận B và signal của A đã aborted. e2e: mock làm chậm phản hồi của bộ lọc cũ trên cả hai trang, chờ quá thời điểm đó rồi kiểm tên hiển thị là của bộ lọc mới. |
| AC-05 | AC-05: Chuyển trang trước và sau hoạt động ở cả hai màn, mỗi lần bấm gửi đúng một request đúng trang và giữ nguyên từ khóa hoặc bộ lọc đang chọn. | e2e/list-requests.spec.ts: Next rồi Prev trên Users khi có từ khóa (page=2 rồi 1, search giữ nguyên) và trên bảng xếp hạng (offset=20 rồi 0, mode/level/period giữ nguyên). |
| AC-06 | AC-06: Đổi quyền một người dùng ở Users vẫn gửi PUT rồi tải lại danh sách đúng một lần với trang và từ khóa đang áp dụng. | e2e/list-requests.spec.ts: chấp nhận hộp confirm, mock PUT /api/admin/users/:id, kiểm thứ tự PUT rồi một GET có page và search hiện hành. |
| AC-07 | AC-07: getLeaderboard và getFriendsLeaderboard chuyển signal xuống fetch; gọi không có signal vẫn cho URL như trước. | Vitest lib/api/__tests__/leaderboard.test.ts: stub fetch, kiểm init.signal và URL khi có và không có options. |

## Vấn đề

Ô tìm kiếm ở trang admin Users nằm trong phụ thuộc của fetchUsers, nên mỗi phím gõ gửi một request; API chạy cả findMany lẫn count với contains. Bấm Search hoặc Enter gọi lại lần nữa, còn gõ khi đang ở trang 3 thì vẫn tìm ở trang 3. Bảng xếp hạng đổi bộ lọc khi đang ở trang lớn hơn 1 thì gọi một lượt với trang cũ rồi lượt nữa với trang 1. Cả hai trang không hủy hay bỏ qua request cũ, nên phản hồi về muộn có thể ghi đè kết quả đúng.

## Cách làm

Đã đối chiếu code: cả ba lỗi trong phiếu đều có thật. Chỉ cần sửa phía client. Không sửa `api/admin/users/route.ts` và `lib/api/client.ts`: `apiClient` đã nhận `RequestInit` nên truyền `signal` được ngay. Lưu ý khi request bị hủy, `apiClient` không ném lỗi mà trả `{ success: false, error: 'Network error' }`, nên bắt buộc phải bỏ qua kết quả của request đã hủy, nếu không bảng sẽ bị xóa trắng.

0. Viết `docs/plans/20261225-bo-goi-api-thua-users-xep-hang.md` theo `_template.md`, trạng thái `approved`, liệt kê đủ file. Commit `test:` trước, rồi mới commit code. Không thêm comment, không thêm dependency.

1. Tạo `src/lib/latest-request.ts` (thuần, không React): `startRequest<T>(load: (signal: AbortSignal) => Promise<T>, onResult: (result: T) => void): () => void`. Hàm tạo `AbortController`, gọi `load(signal)`, chỉ gọi `onResult` khi `signal.aborted` là false; trả về hàm hủy gọi `abort()`. Hai trang dùng hàm hủy này làm cleanup của `useEffect`.

2. `src/lib/api/leaderboard.ts`: thêm tham số thứ hai tùy chọn `options?: { signal?: AbortSignal }` cho `getLeaderboard` và `getFriendsLeaderboard`, chuyển xuống `apiClient`. Giữ nguyên cách dựng URL: offset 0 không xuất hiện trong query, server mặc định 0.

3. `admin/users/page.tsx`:
- Tách `search` (chữ trong ô nhập) khỏi `query = { search, page }` (thứ đã áp dụng). Effect tải dữ liệu chỉ phụ thuộc object `query`: `setLoading(true)`, rồi `return startRequest(...)`; `onResult` cập nhật users, total và `setLoading(false)`.
- Effect debounce phụ thuộc `[search, query.search]`: nếu bằng nhau thì thôi; nếu khác thì `setTimeout` 300 ms rồi `setQuery({ search, page: 1 })`; cleanup `clearTimeout`.
- Enter và nút Search đều gọi một hàm `setQuery({ search, page: 1 })`. `query.search` đổi nên cleanup tự hủy timer đang chờ, không có request thứ hai. Bấm Search với từ khóa cũ vẫn tải lại đúng một lần vì object mới.
- Prev/Next: `setQuery(q => ({ ...q, page: q.page ± 1 }))`, disable thêm khi `loading` để không sang trang theo `total` của từ k

## Cách kiểm thử

Chạy từ `typing-adventure/`:
1. `pnpm --filter @typing-adventure/web exec vitest run latest-request leaderboard`
2. `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm test`
3. Nạp env worktree: `set -a && . ../.wt-env && set +a`, bảo đảm có `AUTH_SECRET` trong môi trường hoặc `apps/web/.env`, rồi `pnpm --filter @typing-adventure/web test:e2e list-requests.spec.ts`

Kiểm tay: mở DevTools tab Network, vào `/admin/users` bằng tài khoản admin, gõ nhanh rồi bấm Enter; vào `/leaderboard`, sang trang 3 rồi đổi từng bộ lọc. Mỗi thao tác chỉ có một request.

## Rủi ro

- Request bị hủy được `apiClient` trả thành 'Network error': quên bỏ qua kết quả đã hủy sẽ làm bảng xếp hạng trống.
- Hủy phía trình duyệt không dừng truy vấn DB đã chạy; phần giảm tải đến từ việc gửi ít request hơn.
- e2e trang admin cần cookie phiên ký đúng `AUTH_SECRET` mà server đang dùng; lệch secret thì bị chuyển về /login.
- StrictMode ở dev gửi hai request lúc mount, đếm từ đầu sẽ báo sai.
- Ô tìm kiếm phản hồi chậm hơn khoảng 300 ms khi không bấm Enter hoặc Search; đây là chủ ý.
- Không trùng file với phiếu đang chạy nên không cần chờ phiếu nào.
