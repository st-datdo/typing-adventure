# Plan: apiClient giữ Content-Type và xét res.ok

Trạng thái: draft
Lesson/PR: hub-task 3be76a69 · BACKLOG: không

## Mục tiêu
- `apiClient` (`typing-adventure/apps/web/src/lib/api/client.ts`) luôn gửi `Content-Type: application/json` mặc định và vẫn giữ header của caller. Hiện tại `...options` đứng sau nên `options.headers` thay hẳn object đã gộp. Nếu caller truyền `Headers` instance thì `...` ra rỗng, nên Content-Type cũng mất.
- Phân biệt các loại lỗi: fetch ném lỗi → `'Network error'`. Phản hồi không ok, thân không phải envelope (trang HTML 500, 502 của proxy, JSON lạ) → `'Server error (<status>)'`. Phản hồi ok nhưng thân không phải JSON → `'Invalid response'`.
- Không làm: xem mục Ngoài phạm vi.

## Requirements
| ID | EARS | Test |
|---|---|---|
| APC-01 | WHEN caller truyền `headers` (object thường hoặc `Headers`) không có Content-Type THE SYSTEM SHALL gửi request có cả `content-type: application/json` lẫn các header của caller, và giữ `method`/`body` | `typing-adventure/apps/web/src/lib/api/__tests__/client.test.ts` |
| APC-02 | IF phản hồi có `ok=false` và thân không parse được JSON (vd `text/html` 500) THEN THE SYSTEM SHALL trả `{ success: false, error: 'Server error (500)' }` | như trên |
| APC-03 | IF phản hồi có `ok=false` và thân là JSON không có trường `success` kiểu boolean (vd 502 `{"message":"Bad gateway"}`) THEN THE SYSTEM SHALL trả `{ success: false, error: 'Server error (502)' }` | như trên |
| APC-04 | IF phản hồi có `ok=true` nhưng thân không parse được JSON THEN THE SYSTEM SHALL trả `{ success: false, error: 'Invalid response' }` | như trên |
| APC-05 | (hồi quy, đang xanh) WHEN phản hồi lỗi là envelope `{ success:false, error }` (vd 401/429) THE SYSTEM SHALL trả nguyên envelope; IF `fetch` ném lỗi THEN trả `{ success:false, error:'Network error' }`; WHEN caller tự đặt Content-Type THE SYSTEM SHALL giữ giá trị của caller | như trên |

## Ngoài phạm vi
- Không gộp type `ApiResponse` trùng nhau giữa `lib/api/client.ts` và `lib/api-response.ts`. Không sửa `api-response.ts` vì phía server đã đúng.
- Không sửa `CLAUDE.md`. Đề xuất nói CLAUDE.md mô tả apiClient, nhưng thực tế file chỉ ghi "client calls go through `lib/api/*` wrappers", vẫn đúng.
- Không thêm `status` vào kết quả trả về, không i18n chuỗi lỗi. Chuỗi lỗi vẫn là tiếng Anh cố định như `'Network error'` hiện nay.
- Không xử lý body `FormData` (bỏ Content-Type) vì chưa caller nào dùng.
- Không sửa các wrapper `lib/api/*.ts` hay trang admin. Hiện chưa caller nào truyền `headers`, nên bug spread mới chỉ tiềm ẩn.

## Hành vi không đổi
- Phản hồi ok có JSON được trả nguyên trạng, kể cả JSON không có envelope. Phản hồi lỗi có envelope `{success:false,error}` được trả nguyên trạng, nên `res.error` ở `admin/classroom/[id]` và `friends` vẫn hiện thông điệp của server. Test hồi quy: APC-05 và một case ok trong `client.test.ts`.
- `fetch` reject vẫn cho `'Network error'`. Caller tự đặt Content-Type thì giá trị của caller thắng.
- Chữ ký `apiClient<T>(endpoint, options?: RequestInit): Promise<ApiResponse<T>>` giữ nguyên.

## File thay đổi
- `docs/plans/20261214-apiclient-headers-res-ok.md`: plan, do Hub ghi sau khi duyệt.
- `typing-adventure/apps/web/src/lib/api/__tests__/client.test.ts`: tạo mới. Test APC-01..05, stub `fetch` bằng `vi.stubGlobal` và `Response`/`Headers` có sẵn trong Node 20.
- `typing-adventure/apps/web/src/lib/api/client.ts`: sửa cách tạo header và cách đọc phản hồi.

## Interface chạm tới
- Không đổi chữ ký export. Bên trong `apiClient` sẽ làm như sau:
  - `const headers = new Headers(options?.headers)`. Nếu `!headers.has('Content-Type')` thì set `application/json`. Gọi `fetch(endpoint, { ...options, headers })`.
  - Chỉ bọc `fetch` trong try/catch để ra `'Network error'`. Sau đó đọc `await res.text()` và `JSON.parse` trong try riêng.
  - Nếu body là object có `typeof success === 'boolean'` thì trả body. Nếu không và `!res.ok` thì trả `Server error (${res.status})`. Nếu `res.ok` và parse lỗi thì trả `'Invalid response'`. Nếu `res.ok` và JSON hợp lệ thì trả body (hành vi cũ).
  - Lỗi khi đọc `res.text()` (stream đứt) được tính là `'Network error'`.

## Cách kiểm
- Vai test-writer: chạy `pnpm --filter @typing-adventure/web exec vitest run src/lib/api/__tests__/client.test.ts`. APC-01..04 đỏ đúng lý do: APC-01 thiếu content-type; APC-02/04 nhận `'Network error'`; APC-03 nhận nguyên `{message}`. APC-05 xanh.
- Vai implementer: lệnh trên xanh toàn bộ. Sau đó chạy `pnpm test`, `pnpm typecheck` và `pnpm lint` (0 error) trong `typing-adventure/`.

## Lịch sử
- v1 2026-12-14 15:46: bản đầu.
- 14/12/2026: duyệt
