# syncSettingsToDB dùng chung một timer, đổi hai cài đặt trong 300ms thì mất cái đầu trên server

## File thay đổi

- `docs/plans/20261224-gop-dong-bo-cai-dat.md`
- `typing-adventure/apps/web/src/lib/debounced-patch.ts`
- `typing-adventure/apps/web/src/lib/__tests__/debounced-patch.test.ts`
- `typing-adventure/apps/web/src/stores/settings-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-sync.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi đã đăng nhập, gọi setTheme('dark') rồi setSoundEnabled(false) trong 300ms thì updateSettings được gọi đúng một lần với { theme: 'dark', soundEnabled: false }. setAgeGroup gọi trong cùng khoảng đó cũng được gộp vào cùng request. | settings-sync.test.ts: mock @/lib/api/users, fake timers, gọi các setter cách nhau 100ms, tua 300ms, kiểm số lần gọi và payload. |
| AC-02 | Đổi cùng một trường nhiều lần, mỗi lần cách nhau dưới 300ms, chỉ gửi một request với giá trị cuối. Thay đổi sau khi request đã gửi tạo request mới chỉ chứa trường mới đổi. | settings-sync.test.ts: gọi setWordCount 11, 12, 13 rồi tua 300ms, mong một lần gọi { wordCount: 13 }; sau đó setTheme và tua 300ms, mong lần gọi thứ hai chỉ có theme. |
| AC-03 | Gọi clearAll hoặc setIsLoggedIn(false) khi còn thay đổi cài đặt và hồ sơ đang chờ thì không có request nào được gửi. Đăng nhập lại rồi đổi một trường thì request không chứa dữ liệu chờ cũ. | settings-sync.test.ts: đổi theme và tên, gọi từng hàm huỷ, tua 2000ms, mong updateSettings và updateProfile không được gọi; đăng nhập lại, đổi một trường, kiểm payload. |
| AC-04 | Gõ tên 10 ký tự liên tục, mỗi phím cách nhau 100ms, chỉ gọi updateProfile một lần với tên đầy đủ sau 500ms, còn playerName trong store đổi ngay ở từng phím. | settings-sync.test.ts: lặp setPlayerName với chuỗi dài dần, kiểm state sau mỗi lần, tua 500ms, kiểm một lần gọi và payload. |
| AC-05 | Tên rỗng hoặc chỉ có khoảng trắng không được gửi. Gõ 'A' rồi xoá hết trước khi hết thời gian chờ cũng không gửi 'A'; nếu có đổi avatar cùng lúc thì chỉ avatar được gửi. | settings-sync.test.ts: các ca '', ' ', 'A' rồi '', và 'A' rồi '' kèm setPlayerAvatar; tua 500ms, kiểm lời gọi updateProfile. |
| AC-06 | Khách chưa đăng nhập đổi cài đặt, tên hoặc avatar không gọi API. Các test settings có sẵn vẫn xanh mà không phải sửa. | Thêm ca khách trong settings-sync.test.ts; chạy pnpm --filter @typing-adventure/web exec vitest run settings và xem diff không đụng file test cũ. |

## Vấn đề

Trong settings-store.ts, syncSettingsToDB(data) chỉ nhận đúng một trường vừa đổi, nhưng mọi setter dùng chung một settingsSyncTimer. Lần gọi sau clearTimeout lần trước mà không gộp dữ liệu, nên đổi hai cài đặt khác nhau trong vòng 300ms thì chỉ cài đặt cuối được PUT lên /api/users/me/settings. Lần tải trang sau, loadFromServer lấy giá trị cũ trên server đè lên máy. clearAll cũng không huỷ timer đang chờ. Ngược lại, syncProfileToDB không debounce: ô tên trong SettingsPanel gửi một PUT cho mỗi phím gõ, và khi ô trống thì API trả lỗi vì name yêu cầu min(1).

## Cách làm

Lỗi có thật: syncSettingsToDB chỉ giữ patch của lần gọi cuối, clearAll không huỷ timer, setPlayerName gửi PUT ở mỗi phím. API settings đã merge patch vào dữ liệu cũ nên chỉ cần sửa phía client.

1. Viết docs/plans/20261224-gop-dong-bo-cai-dat.md theo _template.md, trạng thái approved, liệt kê đúng các file trong plan này.
2. Commit `test:` trước (test đỏ), sau đó commit `fix:` không sửa file test.
3. Tạo typing-adventure/apps/web/src/lib/debounced-patch.ts, export `createDebouncedPatch<T extends object>(send: (patch: Partial<T>) => void, delayMs: number)` trả về:
   - `push(patch)`: gộp nông vào patch đang chờ (giá trị sau đè giá trị trước), đặt lại timer.
   - `drop(key)`: bỏ một trường khỏi patch đang chờ; nếu patch rỗng thì huỷ timer.
   - `cancel()`: huỷ timer và xoá patch đang chờ.
   Khi timer chạy: lấy patch ra, đặt lại rỗng TRƯỚC khi gọi send, không gọi send với patch rỗng.
4. Trong settings-store.ts:
   - Thay settingsSyncTimer bằng một hàng đợi settings 300ms gọi updateSettings, giữ việc nuốt lỗi promise như hiện tại (`?.catch?.(() => {})`).
   - Thêm hàng đợi profile riêng 500ms gọi updateProfile, cũng nuốt lỗi. setPlayerName và setPlayerAvatar cùng đi qua hàng đợi này.
   - setPlayerName: luôn set state ngay để ô nhập không trễ. Khi đã đăng nhập: value.trim() rỗng thì `drop('name')` (để tên gõ dở trước đó cũng không bị gửi), ngược lại `push({ name: value })`. Gửi nguyên giá trị, không tự trim.
   - setAgeGroup đi qua hàng đợi settings thay vì gọi updateSettings ngay, để tránh hai PUT chồng nhau trong bước đọc-gộp-ghi của server.
   - clearAll và setIsLoggedIn(false) gọi cancel() trên cả hai hàng đợi. setIsLoggedIn(true) không huỷ.
5. Không sửa SettingsPanel, useProfileSync, users.ts, hai API route hay các file test cũ. Không thêm dependency, không thêm comment trong code.

## Cách kiểm thử

Từ typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run settings debounced-patch`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). Nếu typecheck thiếu Prisma client thì chạy `pnpm --filter @typing-adventure/db db:generate` trước. Kiểm tay nếu có DB: đăng nhập, mở Cài đặt và tab Network, đổi nhanh hai cài đặt thì thấy một PUT /api/users/me/settings có cả hai trường; gõ tên liên tục thì thấy một PUT /api/users/me; xoá trống tên thì không có PUT; tải lại trang thì cài đặt vẫn giữ.

## Rủi ro

- Tên, avatar và nhóm tuổi nay gửi trễ 300–500ms, nên đóng hoặc tải lại trang ngay trong khoảng đó có thể mất thay đổi cuối trên server. Các cài đặt khác vốn đã có giới hạn này; gửi nốt khi rời trang nằm ngoài phạm vi phiếu.
- Đăng xuất ngay sau khi đổi sẽ bỏ thay đổi đang chờ, đúng theo tiêu chí của phiếu.
- Một trường không hợp lệ trong patch gộp khiến API từ chối cả patch. Các control hiện tại chỉ cho giá trị nằm trong schema nên rủi ro thấp.
- Request đã gửi trước khi đăng xuất không bị huỷ; chỉ huỷ dữ liệu còn chờ.
- Để tên trống thì server giữ tên cũ, tải lại trang sẽ hiện lại tên cũ.
