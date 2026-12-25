# Bảng xếp hạng che tên nhưng API hồ sơ công khai trả tên đầy đủ và lịch sử chơi cho khách

## File thay đổi

- `docs/plans/20261225-ho-so-cong-khai-rut-gon.md`
- `typing-adventure/apps/web/src/lib/mask-name.ts`
- `typing-adventure/apps/web/src/lib/profile-access.ts`
- `typing-adventure/apps/web/src/lib/__tests__/mask-name.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/profile-access.test.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/sessions/route.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-streak.test.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-privacy.test.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/sessions/__tests__/user-sessions-access.test.ts`
- `typing-adventure/apps/web/src/app/api/daily-challenge/leaderboard/__tests__/daily-leaderboard.test.ts`
- `typing-adventure/apps/web/src/app/(social)/profile/[id]/page.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/profile-privacy.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khách, người lạ đã đăng nhập, và người có lời mời PENDING hoặc BLOCKED gọi GET /api/users/[id] chỉ nhận id, tên đã che, avatar, records (bestWpm, bestAccuracy, bestScore, totalGames, totalWords), achievements chỉ có achievementId, và limited: true. | public-profile-privacy.test.ts: với từng loại người xem, so khớp chính xác tập khoá của JSON; khẳng định JSON không chứa tên đầy đủ, createdAt, dayStreak, maxDayStreak, lastPlayDate, unlockedAt, raceResults. |
| AC-02 | Chính chủ, bạn bè ACCEPTED (cả hai chiều gửi lời mời) và phụ huynh của bé nhận hồ sơ đầy đủ như trước, kèm limited: false; người dùng không tồn tại vẫn trả 404. | public-profile-privacy.test.ts và profile-access.test.ts: kiểm từng quan hệ, gồm anh chị em cùng parentId được xem và phụ huynh nhà khác không được xem; public-profile-streak.test.ts vẫn xanh. |
| AC-03 | GET /api/users/[id]/sessions trả 401 cho khách, 403 cho người đăng nhập không có quyền, và 200 kèm danh sách ván cho chính chủ, bạn bè ACCEPTED, phụ huynh. | user-sessions-access.test.ts: kiểm mã trạng thái và khẳng định gameSession.findMany không được gọi trong các trường hợp 401 và 403. |
| AC-04 | maskName không trả nguyên tên có 1 đến 3 ký tự: "An" thành "A***", "Bảo" thành "B***" (cả dạng NFC và NFD), tên 1 ký tự, rỗng hoặc null thành "***"; "Minh Anh" vẫn là "Min***". | mask-name.test.ts với từng giá trị trên; daily-leaderboard.test.ts cập nhật 'Chi' thành 'C***' và leaderboard-routes.test.ts vẫn xanh. |
| AC-05 | Trang hồ sơ với dữ liệu rút gọn hiện tên đã che, avatar, thành tích tổng quát và ghi chú kết bạn; không hiện ngày tham gia, chuỗi ngày, ván gần đây, lịch sử đua, không có "Invalid Date", không lỗi trang và không gọi /api/users/[id]/sessions. | e2e/profile-privacy.spec.ts: mock API bằng page.route trả limited: true, kiểm nội dung trang, bắt sự kiện pageerror và ghi lại các request. |
| AC-06 | Trang hồ sơ với dữ liệu đầy đủ vẫn hiện tên đầy đủ, ngày tham gia, chuỗi ngày, ván gần đây và lịch sử đua, không có ghi chú rút gọn. | e2e/profile-privacy.spec.ts: mock phiên đăng nhập và API trả limited: false kèm sessions và raceResults, kiểm các phần đó hiển thị. |

## Vấn đề

/api/leaderboard che tên bằng `maskName` nhưng vẫn trả `userId`, và trang bảng xếp hạng gắn link tới /profile/[userId]. GET /api/users/[id] và /api/users/[id]/sessions không kiểm tra đăng nhập hay quan hệ bạn bè; middleware cũng không chặn. Khách chỉ cần bấm link là thấy tên đầy đủ, ngày tham gia, chuỗi ngày chơi, lịch sử đua và 20 ván gần nhất kèm thời điểm chơi. Ngoài ra `maskName` trả nguyên tên từ 3 ký tự trở xuống, nên các tên như "An", "Bảo" không hề được che.

## Cách làm

Viết plan docs/plans/20261225-ho-so-cong-khai-rut-gon.md theo _template.md (approved) trước. Commit `test:` trước, `feat:` sau; commit feat không sửa file test. Không thêm comment vào code.

1. lib/mask-name.ts: tách ký tự bằng `Array.from((name ?? '').trim().normalize('NFC'))`. 0 hoặc 1 ký tự -> '***'; 2-3 ký tự -> ký tự đầu + '***' ("An" -> "A***", "Bảo" -> "B***"); từ 4 ký tự giữ cách cũ (3 ký tự đầu + '***'). Hàm này dùng chung với bảng thử thách ngày, nên sửa kỳ vọng 'Chi' thành 'C***' trong daily-leaderboard.test.ts (2 chỗ). Nếu nhánh chính đã có test khác kỳ vọng tên ngắn nguyên vẹn thì cập nhật tương tự.

2. lib/profile-access.ts (mới): `canViewFullProfile(viewer: SessionUser | null, targetId: string): Promise<boolean>`.
- viewer null -> false, không truy vấn DB.
- viewer.id === targetId -> true, không truy vấn DB.
- Đọc target `{ id, parentId }`; không có -> false. Cùng gia đình khi `householdIdOf(viewer) === (target.parentId ?? target.id)` (dùng lại householdIdOf ở child-auth.ts): gồm phụ huynh xem con, con xem phụ huynh, anh chị em.
- Còn lại: `prisma.friendship.findFirst` với status 'ACCEPTED' và OR hai chiều initiator/receiver. PENDING và BLOCKED không có quyền.
Quyền luôn tính ở server từ getSessionUser(), không nhận từ client.

3. GET /api/users/[id]: gọi getSessionUser + canViewFullProfile bên trong try/catch.
- Có quyền: giữ nguyên select và cách tính dayStreak hiện tại, thêm `limited: false`.
- Không có quyền: dùng select RIÊNG, không lấy dữ liệu nhạy cảm khỏi DB, và trả đúng các khoá: id, name (qua maskName), avatar, records (null hoặc bestWpm, bestAccuracy, bestScore, totalGames, totalWords), achievements (chỉ achievementId), `limited: true`. Không có createdAt, dayStreak, maxDayStreak, lastPlayDate, unlockedAt, raceResults. Khi sắp xếp achievements không để lộ thời điểm: orderBy achievementId.
- User không tồn tại: vẫn 404.

4. GET /api/users/[id]/sessions: chưa đăng nhập -> unauthorized() (401); đăng nhập nhưng không có quyền -> err('Forbidden'

## Cách kiểm thử

Trong typing-adventure/: `pnpm --filter @typing-adventure/web exec vitest run mask-name profile-access public-profile user-sessions-access daily-leaderboard leaderboard-routes`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint`, và `pnpm --filter @typing-adventure/web test:e2e profile-privacy`. Thử tay nếu có DB: mở /leaderboard khi chưa đăng nhập, bấm một tên, xem phản hồi /api/users/[id] trong tab Network; làm lại bằng tài khoản bạn bè và tài khoản phụ huynh.

## Rủi ro

- Còn một đường lộ tên ngoài phạm vi phiếu: người đã đăng nhập gửi lời mời bằng userId rồi đọc tên đầy đủ của người nhận trong mục `sent` của /api/friends/requests. Phiếu fa7f6231 đang sửa file đó và chỉ bỏ email; nên mở phiếu riêng để che tên người nhận khi lời mời chưa được chấp nhận.
- Tên từ 4 ký tự vẫn lộ 3 ký tự đầu ("Minh" thành "Min***"), giữ như hiện tại.
- Giáo viên và admin không phải bạn bè chỉ thấy bản rút gọn ở /profile; họ dùng các trang và API admin riêng.
- Trùng file với phiếu đang chạy: trang hồ sơ (106b5d55, 19609d90), vi.ts/en.ts (nhiều phiếu), daily-leaderboard.test.ts (c7fb6135). Khi rebase phải giữ thay đổi của các phiếu đó.
- Hồ sơ của người không phải chính chủ tốn thêm tối đa 2 truy vấn nhỏ theo khoá/index có sẵn.
