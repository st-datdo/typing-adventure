# Một ván có thể bị lưu nhiều lần khi phiên đăng nhập làm mới hoặc khi quay lại trang lúc bảng kết quả còn mở

## File thay đổi

- `docs/plans/20261225-luu-moi-van-mot-lan.md`
- `typing-adventure/apps/web/src/lib/finished-game-claims.ts`
- `typing-adventure/apps/web/src/lib/__tests__/finished-game-claims.test.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/e2e/save-game-once.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Đã đăng nhập, bảng kết quả đang mở, phiên được tải lại (cùng user, object mới): ván đó chỉ có đúng 1 POST /api/sessions. | e2e save-game-once.spec.ts: mock API như achievements-sync.spec.ts, chơi xong một ván, chờ POST đầu tiên, dispatch visibilitychange trên document, chờ số GET /api/auth/session tăng thêm, đợi 500ms rồi kiểm số POST /api/sessions bằng 1. Test này phải đỏ trên code cũ. |
| AC-02 | Rời trang chính bằng điều hướng client khi bảng kết quả còn mở rồi quay lại: không có thêm POST /api/sessions, và totalGames cùng số mục lịch sử trong localStorage không tăng. | e2e: sau khi ván đã lưu, gọi el.click() trên link /games trong side-nav, chờ URL /games, page.goBack(), chờ .celebration-content hiện lại (chứng tỏ store còn giữ, không phải tải lại trang). Kiểm POST vẫn là 1; trong typingAdventure_records, totalGames và history.length bằng giá trị trước khi rời trang. |
| AC-03 | Chơi hai ván liên tiếp thì lưu đủ 2 ván, kể cả khi hai kết quả có số liệu giống nhau. | Unit finished-game-claims.test.ts: hai object GameResult khác nhau nhưng cùng giá trị đều được claim true. e2e: chơi một ván, bấm chơi lại, chơi hết ván hai, kiểm có đúng 2 POST /api/sessions và totalGames tăng 2. |
| AC-04 | Việc ghi kỷ lục tại máy và việc lưu lên server được đánh dấu độc lập: mỗi việc chạy đúng một lần cho mỗi ván, việc này không chặn việc kia. | Unit: cùng một result, claim 'record' trả true rồi false; claim 'save' sau đó vẫn trả true rồi false. |
| AC-05 | Khách chưa đăng nhập chơi xong một ván: không gọi POST /api/sessions, kỷ lục tại máy vẫn ghi 1 ván. | e2e với session null: chơi xong một ván, đợi 500ms, kiểm không có POST /api/sessions và totalGames trong localStorage bằng 1. |
| AC-06 | Ván kết thúc khi phiên đăng nhập còn đang tải vẫn được lưu đúng 1 lần sau khi phiên tải xong. | e2e: mock GET /api/auth/session giữ phản hồi tới khi bảng kết quả đã hiện, kiểm lúc đó chưa có POST; thả phản hồi có user rồi kiểm có đúng 1 POST /api/sessions. |

## Vấn đề

Trong GameEngine, effect gọi saveSession phụ thuộc [result, showCelebration, session] và không đánh dấu ván đã lưu. SessionProvider dùng cấu hình mặc định; theo hiểu biết về next-auth (chưa chạy thử), mặc định này tải lại phiên khi tab được mở lại và tạo object session mới, nên effect chạy lại và POST cùng một ván lần nữa. Ngoài ra result và showCelebration nằm trong store toàn cục: rời trang chính khi bảng kết quả còn mở rồi quay lại thì GameEngine mount lại, cả effect này lẫn effect recordFinishedGame trong useGameEngine đều chạy lại. API /api/sessions luôn tạo bản ghi mới và tăng totalGames, totalWords, không có khoá chống trùng.

## Cách làm

Đã đọc code: cả hai effect chỉ dựa vào result, showCelebration (và session), không có dấu "ván này đã xử lý". Sửa ở client bằng danh tính object GameResult: mỗi ván xong, game-store tạo một object result mới, nên hai ván có số liệu giống nhau vẫn là hai object khác nhau.

1. Viết docs/plans/20261225-luu-moi-van-mot-lan.md theo _template.md, đánh dấu approved.
2. Commit `test:` trước (unit và e2e), rồi commit sửa code không đụng file test.
3. Tạo apps/web/src/lib/finished-game-claims.ts: hàm thuần cấp module `claimFinishedGame(task: 'record' | 'save', result: GameResult): boolean`. Mỗi task có một WeakSet<GameResult> riêng; lần đầu trả true và ghi dấu, các lần sau trả false. Dấu phải nằm ở cấp module, không dùng useRef/useState, vì GameEngine unmount là mất. Không so sánh theo giá trị.
4. hooks/useGameEngine.ts: trong effect "Save result when game finishes", sau điều kiện `result && showCelebration`, chỉ chạy playComplete và recordFinishedGame khi `claimFinishedGame('record', result)` trả true. Giữ nguyên lời gọi recordFinishedGame và tham số đang có ở nhánh chính lúc làm (record-finished-game.test.ts kiểm bằng regex).
5. components/game/GameEngine.tsx: trong effect lưu ván, giữ kiểm tra `!result || !showCelebration || !session` TRƯỚC, sau đó `if (!claimFinishedGame('save', result)) return`, rồi mới setSyncStatus('syncing') và saveSession. Thứ tự này bắt buộc: khi phiên còn đang tải hoặc là khách thì không được đánh dấu, để phiên tải xong vẫn lưu được ván. Giữ session trong mảng phụ thuộc.
6. Không trả lại dấu khi lưu thất bại: phản hồi lỗi mạng có thể đến sau khi server đã ghi, thử lại sẽ tạo bản trùng. SyncIndicator vẫn báo offline như cũ.

Không đổi SessionProvider, game-store, API hay schema DB. Khoá chống trùng phía server cần migration, nằm ngoài phiếu này. Không thêm jsdom hay testing-library: vitest của web chạy môi trường node, nên phần hành vi React kiểm bằng Playwright. Nếu các phiếu khác đã đổi hai effect này, chỉ chèn guard vào code hiện có, không khôi p

## Cách kiểm thử

Trong typing-adventure/: `pnpm --filter @typing-adventure/web exec vitest run finished-game-claims record-finished-game`, sau đó `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi). E2E: nạp PORT bằng `set -a && . ../.wt-env && set +a`, rồi `pnpm --filter @typing-adventure/web test:e2e save-game-once achievements-sync`. Hai spec đều phải xanh; achievements-sync xác nhận luồng lưu rồi xét huy hiệu không đổi.

## Rủi ro

- Lưu thất bại thì ván đó không được gửi lại khi phiên làm mới. Trước đây việc gửi lại chỉ xảy ra tình cờ; đổi lại là không tạo bản trùng.
- Chỉ chặn trùng ở client trong một lần tải trang. API vẫn nhận bản trùng nếu client khác cố gửi lại; khoá phía server cần migration, nên làm phiếu riêng.
- Nếu đặt claim trước khi kiểm session, ván xong lúc phiên đang tải sẽ mất; tiêu chí cuối canh lỗi này.
- Nhiều phiếu đang chạy cùng sửa GameEngine.tsx và useGameEngine.ts (nhất là 096fd7d1, 4193c2de, a35f69ad), dễ xung đột khi merge; giữ thay đổi ở hai file này thật nhỏ.
- Cách next-auth tải lại phiên khi có visibilitychange chưa được chạy thử; e2e phải chờ thấy GET /api/auth/session tăng thêm, nếu không test sẽ xanh giả.
