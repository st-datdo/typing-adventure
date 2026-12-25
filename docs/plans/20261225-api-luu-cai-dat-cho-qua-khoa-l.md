# API lưu cài đặt cho qua khoá lạ, và ba cài đặt đang dùng không được kiểm tra giá trị

## File thay đổi

- `docs/plans/20261225-schema-cai-dat-chat.md`
- `typing-adventure/apps/web/src/lib/settings-schema.ts`
- `typing-adventure/apps/web/src/lib/__tests__/settings-schema.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-known-keys.test.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-schema-contract.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | SS-01: PUT /api/users/me/settings nhận breakMinutes 0, 15, 20, 30; postureSeen true/false; ghostSource off, best, average, last: trả 200 và giá trị được gộp vào settings. | Vitest settings-known-keys.test.ts: gọi route.PUT với từng giá trị, kiểm status 200 và data.settings truyền vào prisma.user.update. |
| AC-02 | SS-02: Giá trị sai như breakMinutes 7, "15" hoặc null, ghostSource "abc", postureSeen "true", hideFromLeaderboard 1 bị trả 400 và không ghi DB. | Vitest settings-known-keys.test.ts: it.each các giá trị sai, kiểm status 400, success false và update không được gọi. |
| AC-03 | SS-03: Khoá không khai báo trong body không được ghi vào DB, còn cài đặt hợp lệ gửi cùng request vẫn được lưu với status 200. | Vitest settings-known-keys.test.ts: PUT { theme: 'light', junk: 'x'.repeat(10000) }, kiểm settings ghi vào có theme 'light' và không có junk. |
| AC-04 | SS-04: Khoá lạ đã nằm sẵn trong settings của DB bị bỏ ở lần lưu kế tiếp, còn mọi khoá đã khai báo giữ nguyên giá trị. | Vitest settings-known-keys.test.ts: findUnique trả { theme: 'dark', ghostSource: 'best', junk: 1 }, PUT { soundEnabled: false }, kiểm settings ghi vào bằng đúng { theme: 'dark', ghostSource: 'best', soundEnabled: false }. Vitest settings-schema.test.ts kiểm pickKnownSettings với null, mảng và chuỗi trả {}. |
| AC-05 | SS-05: hideFromLeaderboard được khai báo: gửi true thì được lưu, và giá trị đã có trong DB không mất khi lưu cài đặt khác. | Vitest settings-known-keys.test.ts: một ca PUT { hideFromLeaderboard: true }, một ca DB có sẵn hideFromLeaderboard true rồi PUT { theme: 'light' }; cả hai kiểm settings ghi vào còn hideFromLeaderboard true. |
| AC-06 | SS-06: Mọi khoá settings-store gửi qua settingsSync.push đều có trong schema và đi qua schema không bị mất; thêm setter mới mà quên khai báo ở API thì test đỏ. | Vitest settings-schema-contract.test.ts tự duyệt các hàm set* của store và so hai chiều với khoá của userSettingsSchema. QC tạm bỏ ghostSource khỏi schema, xác nhận test này đỏ, rồi hoàn lại. |

## Vấn đề

`settingsSchema` trong PUT /api/users/me/settings dùng `.passthrough()`, nên mọi khoá lạ với kích thước bất kỳ đều được gộp vào cột JSON `settings` và tồn tại mãi vì mỗi lần lưu chỉ trộn thêm. Ba cài đặt mà store đang gửi là `breakMinutes`, `postureSeen` và `ghostSource` không có trong schema, chỉ lọt qua nhờ passthrough, nên server không kiểm tra giá trị. Người thêm cài đặt mới cũng không nhận được lỗi khi quên khai báo ở API.

## Cách làm

Làm sau ba phiếu trợ năng (phông dễ đọc, tương phản cao, đọc hướng dẫn phím), vì cả ba cùng thêm khoá vào route này. Trước khi sửa, đọc lại route.ts và settings-store.ts mới nhất và giữ nguyên mọi khoá cùng ràng buộc mà các phiếu đó đã thêm.

1. Viết plan docs/plans/20261225-schema-cai-dat-chat.md theo _template.md, trạng thái approved, có ID yêu cầu SS-01..SS-06. Commit `test:` trước, commit sửa code sau; commit sửa code không đụng file test.

2. Tạo apps/web/src/lib/settings-schema.ts, theo kiểu lib/progress-schema.ts. File route của Next không được export thêm hằng nên schema phải tách ra.
- Chuyển nguyên các khoá hiện có của `settingsSchema` sang `export const userSettingsSchema = z.object({...})`, bỏ `.passthrough()`. Dùng chế độ strip mặc định của Zod, KHÔNG dùng `.strict()`: client gửi gộp nhiều cài đặt trong một request, một khoá lạ từ bản client cũ hoặc mới hơn không được làm mất các cài đặt hợp lệ đi cùng.
- Thêm `breakMinutes`: z.number().refine((v) => BREAK_MINUTE_OPTIONS.includes(v)).optional().
- Thêm `postureSeen`: z.boolean().optional().
- Thêm `ghostSource`: enum lấy từ GHOST_SOURCES. Hằng này là readonly array, không phải tuple, nên ép kiểu sang tuple không rỗng tại chỗ dùng hoặc dùng z.custom/refine; không sửa game-engine.
- Thêm `hideFromLeaderboard`: z.boolean().optional(). Server đang đọc khoá này ở daily-challenge/leaderboard, chưa có UI ghi.
- Export `SERVER_ONLY_SETTING_KEYS = ['hideFromLeaderboard'] as const` để test đối chiếu biết khoá nào không có trong store.
- Export hàm thuần `pickKnownSettings(value: unknown): Record<string, unknown>`: trả về chỉ các khoá có trong `userSettingsSchema.shape` (dùng Object.hasOwn hoặc tương đương); null, mảng hoặc không phải object thì trả {}. Hàm chỉ lọc theo tên khoá, không kiểm tra hay sửa giá trị cũ.

3. route.ts: import schema mới, gộp `{ ...pickKnownSettings(current?.settings), ...parsed.data }`. Nhờ vậy rác đã lưu từ trước cũng được dọn ở lần lưu kế tiếp. Giữ nguyên auth, mã lỗi và dạng response. 

## Cách kiểm thử

Trong typing-adventure/:
- pnpm --filter @typing-adventure/web exec vitest run settings
- pnpm test, pnpm typecheck, pnpm lint, pnpm build: 0 error.
- Các test sẵn có của settings (daily-goal, effects, error-mode và các test phiếu trợ năng thêm vào) phải vẫn pass mà không sửa.
Kiểm tay nếu có DB local: đăng nhập, đổi giờ nghỉ mắt và bóng ma trong Cài đặt, tải lại trang, thấy giá trị được giữ.

## Rủi ro

- Ba phiếu trợ năng cùng sửa route.ts. Nếu bê thiếu khoá của chúng sang schema mới thì cài đặt đó âm thầm không lưu; test đối chiếu SS-06 chặn việc này.
- Dọn khoá lạ cũ là xoá dữ liệu không khôi phục được. Hai khoá mà các route đã đọc thấy dùng từ settings là ageGroup và hideFromLeaderboard, đều được khai báo. DEV cần tìm lại các chỗ đọc hoặc ghi User.settings (kể cả packages/db/prisma/seed.ts) trước khi sửa; thấy khoá khác đang dùng thì khai báo thêm và ghi vào SERVER_ONLY_SETTING_KEYS.
- Khoá lạ bị bỏ im lặng chứ không báo 400. Đây là lựa chọn có chủ ý để không làm mất cài đặt hợp lệ trong cùng request gộp; người thêm cài đặt mới nhận lỗi từ test đối chiếu.
- Cách đọc rồi ghi hiện tại vẫn có thể ghi đè khi hai request chạy song song; ngoài phạm vi phiếu này.
