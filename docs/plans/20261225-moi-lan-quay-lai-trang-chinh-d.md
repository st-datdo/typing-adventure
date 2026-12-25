# Mỗi lần quay lại trang chính đều tải lại hồ sơ, thống kê, lịch sử và huy hiệu dù vẫn là một người dùng

## File thay đổi

- `docs/plans/20261225-khong-tai-lai-khi-quay-ve.md`
- `typing-adventure/apps/web/src/lib/user-load.ts`
- `typing-adventure/apps/web/src/lib/login-loads.ts`
- `typing-adventure/apps/web/src/lib/child-sync-cache.ts`
- `typing-adventure/apps/web/src/lib/achievement-sync.ts`
- `typing-adventure/apps/web/src/lib/records-sync.ts`
- `typing-adventure/apps/web/src/lib/__tests__/records-sync.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/user-load.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/login-loads.test.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/records-store-pending-games.test.ts`
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`
- `typing-adventure/apps/web/src/hooks/useProfileSync.ts`
- `typing-adventure/apps/web/src/hooks/useChildProgressSync.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/e2e/return-home-no-reload.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Cùng userId, đi từ trang chính sang /games rồi quay lại bằng link trong app: không có thêm request GET hồ sơ, GET /api/sessions/stats, GET /api/sessions, và màn gõ hiện ra không chờ mạng. | e2e/return-home-no-reload.spec.ts: mock API và ghi log; chờ lần tải đầu xong, sau đó cho GET hồ sơ treo; bấm Menu, link /games, rồi nút về nhà (không dùng page.goto). Màn gõ phải hiện và log không có thêm ba request trên. |
| AC-02 | Trong cùng lần quay lại đó, không gọi lại xét huy hiệu, danh sách huy hiệu và GET tiến độ của bé; tiến độ của bé đổi sau khi quay lại vẫn được gửi lên server. | Cùng file e2e: log không có thêm POST /api/achievements/check, GET /api/achievements và GET tiến độ. Đổi tiến độ ở một trang có useChildProgressSync sau lần mount thứ hai, chờ quá 1,5 giây, thấy request lưu tiến độ. |
| AC-03 | Sau clearUserLocalStores (đăng xuất, đổi bé) hoặc khi userId đổi, hồ sơ, thống kê, lịch sử và huy hiệu của người mới được tải lại đủ; phản hồi về muộn của người cũ không ghi vào store. | login-loads.test.ts với fetch giả: tải u1, gọi clearUserLocalStores, tải u2 thì đủ request; đổi thẳng u1 sang u2 cũng vậy; trả lời muộn cho u1 thì settings và records vẫn là của u2. |
| AC-04 | Lần tải bị lỗi (success false hoặc throw) thì lần chạy sau cùng userId gọi lại; phần đã tải thành công không bị gọi lại; hai lần chạy đồng thời chỉ gọi mạng một lần. | user-load.test.ts cho từng trường hợp; login-loads.test.ts: hồ sơ lỗi còn thống kê thành công thì lần sau chỉ gọi lại hồ sơ. |
| AC-05 | Ván kết thúc trong lúc chờ getStats/getHistory vẫn có trong history và được tính vào records (kỷ lục, totalGames, totalWords) khi phản hồi không chứa ván đó. | login-loads.test.ts: giữ phản hồi, gọi recordFinishedGame, rồi trả phản hồi không có ván đó; kiểm history có ván ở đầu và totalGames bằng số của server cộng 1. |
| AC-06 | Nếu lịch sử server đã chứa ván vừa chơi thì ván đó không bị lặp trong history và không bị cộng hai lần vào totalGames, totalWords. | records-store-pending-games.test.ts: loadFromServer với pending trùng một mục server; thêm trường hợp hai ván giống hệt nhau mà server mới có một. |
| AC-07 | getStats hoặc getHistory lỗi thì records và history cục bộ giữ nguyên. | login-loads.test.ts: cho từng API trả lỗi 500, so sánh store trước và sau. |

## Vấn đề

Cờ "đã tải" nằm trong useRef của component (profileLoadedRef ở GameEngine, loadedRef ở useProfileSync) nên mất khi rời trang. Bé đi từ trang chính sang mini game, bản đồ hay bảng xếp hạng rồi quay lại là gọi lại getProfile, getStats, getHistory(1, 100), xét huy hiệu, lấy danh sách huy hiệu và tiến độ của bé. PlayPage còn giữ LoadingScreen cho tới khi getProfile xong, nên mỗi lần quay lại phải chờ mạng. loadFromServer cũng ghi đè toàn bộ records và history cục bộ, nên phản hồi về muộn có thể đè ván vừa chơi.

## Cách làm

Chuyển cờ "đã tải" từ useRef sang module cấp ứng dụng, khoá theo userId. Mọi trang dùng chung, sống qua điều hướng SPA, mất khi reload.

0. Viết docs/plans/20261225-khong-tai-lai-khi-quay-ve.md theo _template.md, đánh dấu approved. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code, không thêm dependency.

1. Tạo apps/web/src/lib/user-load.ts, thuần TS, không import store:
- `createUserLoad(load: (userId, isCurrent: () => boolean) => Promise<boolean>)` trả `{ run(userId): Promise<void>, isLoaded(userId): boolean, invalidate() }`.
- Chỉ giữ một mục cho userId gần nhất. Cùng userId đang tải thì trả chung promise (StrictMode và nhiều trang chỉ gọi một lần); đã tải xong thì không gọi lại; `load` trả false hoặc throw thì xoá mục để lần mount sau thử lại; userId khác hoặc `invalidate()` thì `isCurrent()` của lần cũ trả false. Lần cũ kết thúc muộn không được đổi trạng thái của mục mới. `run` không bao giờ reject.
- Mỗi load tự đăng ký để `invalidateUserLoads()` xoá tất cả.

2. Tạo apps/web/src/lib/login-loads.ts gồm ba load độc lập, lỗi cái nào chỉ thử lại cái đó:
- `profileLoad`: getProfile, kiểm isCurrent() rồi settings.loadFromServer.
- `recordsLoad`: chụp `new Set(history)` lúc bắt đầu, gọi song song getStats và getHistory(1, 100). Một trong hai lỗi thì trả false và KHÔNG ghi đè store (hiện nay history lỗi sẽ ghi đè bằng mảng rỗng). Kiểm isCurrent(). `pending` là các mục history hiện tại không có trong Set đã chụp (so theo tham chiếu). Gọi records.loadFromServer(stats, serverHistory, pending).
- `achievementsLoad`: gọi syncAchievementsOnLogin.
Nếu nhánh đã có lib/records-sync.ts (từ phiếu 6e192684/4193c2de) thì dùng lại phần gọi API và map history ở đó, không chép lại.

3. achievement-sync.ts: replaceFromServer và syncAchievementsOnLogin trả Promise<boolean> (true chỉ khi đã setAchievements). Giữ epoch, loginSync và hành vi hiện có.

4. records-store.ts: `loadFromServer(serverRecords, serverHistory, pending = [])`. Đặt dữ liệu

## Cách kiểm thử

Chạy trong typing-adventure/:
1. pnpm --filter @typing-adventure/web exec vitest run user-load login-loads records-store achievement-sync
2. pnpm test, pnpm typecheck, pnpm lint (0 lỗi)
3. Nạp ../.wt-env rồi chạy pnpm --filter @typing-adventure/web test:e2e return-home-no-reload achievements-sync

Vitest chạy môi trường node, không có jsdom, nên hành vi mount lại kiểm bằng Playwright; phần logic kiểm bằng unit test với vi.resetModules() và fetch giả như achievement-sync.test.ts.

Kiểm tay: đăng nhập, mở tab Network, sang Mini game, Bản đồ, Bảng xếp hạng rồi về trang chính: không có request tải lại hồ sơ, thống kê, lịch sử, huy hiệu. Đổi sang bé khác ở /who: các request xuất hiện lại.

## Rủi ro

- GameEngine.tsx, records-store.ts, records-sync.ts và clear-user-stores.ts đang bị nhiều phiếu khác sửa: làm sau 4193c2de, chỉ đổi đúng effect tải dữ liệu, giữ phần các phiếu kia thêm vào.
- Dữ liệu đổi từ thiết bị khác chỉ thấy sau khi tải lại trang hoặc đăng nhập lại. Đây là đánh đổi có chủ ý.
- Huy hiệu do chuỗi mục tiêu ngày đạt ở trang khác sẽ được server xét ở ván kế tiếp hoặc lần tải trang sau, không còn xét ngay khi về trang chính.
- getStats và getHistory chạy song song: nếu ván được lưu đúng giữa hai truy vấn, totalGames có thể lệch 1 tới lần tải trang sau.
- Bỏ qua GET tiến độ của bé mà quên subscribe hoặc quên đẩy phần chưa gửi sẽ làm mất đồng bộ; tiêu chí 2 kiểm việc này.
- Cache cấp module không được giữ dữ liệu người dùng ở phía server: chỉ gọi run trong effect.
