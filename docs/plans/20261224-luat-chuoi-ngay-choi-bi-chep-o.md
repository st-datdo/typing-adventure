# Luật chuỗi ngày chơi bị chép ở store và API, tính theo UTC nên lệch ngày của bé ở Việt Nam

## File thay đổi

- `docs/plans/20261224-chuoi-ngay-choi-mot-luat.md`
- `typing-adventure/packages/game-engine/src/day-streak.ts`
- `typing-adventure/packages/game-engine/src/daily-goal.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/day-streak.test.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/records-store-day-streak.test.ts`
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-day-streak.test.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/users/[id]/__tests__/public-profile-streak.test.ts`
- `typing-adventure/apps/web/src/components/history/HistoryPanel.tsx`
- `typing-adventure/apps/web/src/components/history/__tests__/HistoryPanel.test.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Engine export hai hàm thuần nextDayStreak và currentDayStreak. nextDayStreak: cùng ngày giữ nguyên, hôm qua cộng 1, cách từ hai ngày hoặc null trả 1. currentDayStreak: hôm nay hoặc hôm qua giữ nguyên, còn lại trả 0. | Chạy day-streak.test.ts, có ca qua ranh giới tháng, năm và ngày 29/2; đọc day-streak.ts xác nhận không gọi Date.now() hay new Date() không tham số. |
| AC-02 | records-store.updateRecords và POST /api/sessions cùng gọi nextDayStreak với ngày từ getDailyKey, không còn tự tính yesterday hay lấy ngày bằng toISOString().slice(0, 10). | Đọc records-store.ts và api/sessions/route.ts: không còn biến yesterday, 86400000 hay toISOString().slice để tính ngày chơi. |
| AC-03 | Client: chơi lúc 20:00 ngày 23/12 rồi 06:00 ngày 24/12 giờ Việt Nam thì dayStreak từ 1 thành 2 và lastPlayDate là 2026-12-24; chơi thêm lúc 08:00 cùng ngày thì vẫn là 2. | records-store-day-streak.test.ts đặt giờ hệ thống lần lượt 2026-12-23T13:00Z, 2026-12-23T23:00Z, 2026-12-24T01:00Z và gọi updateRecords ở mỗi mốc. |
| AC-04 | Server: record có lastPlayDate 2026-12-23T13:00Z và dayStreak 1, POST /api/sessions lúc 2026-12-23T23:00Z ghi dayStreak 2 và maxDayStreak ít nhất 2; POST tiếp lúc 2026-12-24T01:00Z vẫn ghi 2. | sessions-day-streak.test.ts mock prisma, đặt giờ hệ thống và kiểm tham số update của userRecord.upsert. |
| AC-05 | loadFromServer đổi lastPlayDate dạng timestamp sang ngày Việt Nam: 2026-12-23T23:00:00.000Z thành 2026-12-24, null vẫn là null. | records-store-day-streak.test.ts gọi loadFromServer với hai giá trị này và kiểm records.lastPlayDate. |
| AC-06 | HistoryPanel hiện chuỗi 0 khi ngày chơi cuối cách hôm nay từ hai ngày trở lên, và hiện đúng số đã lưu khi ngày chơi cuối là hôm nay hoặc hôm qua. | HistoryPanel.test.tsx mock store với dayStreak 5, render với ba giá trị lastPlayDate (hôm nay, hôm qua, hai ngày trước) và kiểm nội dung ô history-streak. |
| AC-07 | GET /api/users/[id] trả dayStreak 0 khi ngày chơi cuối cách từ hai ngày trở lên, giữ nguyên maxDayStreak, không trả lastPlayDate; người dùng chưa có records vẫn nhận records null. Trang hồ sơ nhờ đó hiện chuỗi hiện tại là 0. | public-profile-streak.test.ts mock prisma với các ca hôm qua, hai ngày trước và records null, kiểm JSON trả về; đọc page.tsx xác nhận ô chuỗi hiện tại dùng records.dayStreak. |

## Vấn đề

Quy tắc tăng dayStreak được viết hai lần, trong records-store.updateRecords và POST /api/sessions, trong khi CLAUDE.md yêu cầu luật chơi chỉ nằm ở packages/game-engine. Cả hai bản lấy ngày bằng toISOString (UTC), nên ở Việt Nam ván chơi trước 7 giờ sáng bị tính vào hôm trước. Mục tiêu hằng ngày lại dùng localToday() và hàm trong engine, nên hai chuỗi ngày có thể khác nhau. Ngoài ra dayStreak chỉ được tính lại khi chơi ván mới: HistoryPanel và mục chuỗi hiện tại ở trang hồ sơ vẫn hiện số cũ dù bé đã nghỉ nhiều ngày, còn engine đã có currentGoalStreak xử lý đúng việc này cho mục tiêu.

## Cách làm

Quyết định về "ngày": dayStreak dùng ngày Việt Nam cố định qua `getDailyKey(date)` đã có trong engine (UTC+7), ở cả client và server. Không dùng localToday() cho dayStreak: server không biết múi giờ của máy, còn getDailyKey cho cùng kết quả ở hai phía và trùng localToday() khi máy đặt giờ Việt Nam. Không đổi mục tiêu hằng ngày, không đổi schema DB, không thêm dependency.

1. Viết docs/plans/20261224-chuoi-ngay-choi-mot-luat.md theo _template.md, trạng thái approved, trước khi sửa code.
2. Commit `test:` trước (các file test bên dưới), rồi commit `fix:`/`feat:` không đụng file test. Không thêm comment vào code.
3. Engine: export `previousDay` từ daily-goal.ts (chỉ dùng nội bộ package, không cần đưa ra index). Tạo day-streak.ts gồm hai hàm thuần:
   - `nextDayStreak(streak: number, lastPlayDay: string | null, today: string): number`: cùng ngày trả streak; lastPlayDay là hôm qua trả streak + 1; còn lại trả 1.
   - `currentDayStreak(streak: number, lastPlayDay: string | null, today: string): number`: lastPlayDay là hôm nay hoặc hôm qua trả streak; còn lại trả 0.
   Export cả hai từ index.ts.
4. records-store.ts: updateRecords lấy `today = getDailyKey(new Date())`, gọi nextDayStreak và gán lastPlayDate = today; bỏ phần tự tính yesterday. loadFromServer phải đổi timestamp ISO của server bằng `getDailyKey(new Date(serverRecords.lastPlayDate))` thay cho slice(0, 10); nếu bỏ sót chỗ này thì lỗi UTC vẫn còn sau khi đăng nhập. Phiếu a3736719 cũng sửa file này: làm trên bản đã merge và giữ nguyên thay đổi của phiếu đó.
5. POST /api/sessions: tạo một `const now = new Date()`, dùng cho today và cả hai chỗ lastPlayDate; ngày chơi cuối = getDailyKey(record.lastPlayDate) hoặc null; gọi nextDayStreak. Giữ maxDayStreak = max(cũ, mới).
6. GET /api/users/[id]: select thêm records.lastPlayDate, trả dayStreak đã qua currentDayStreak, và loại lastPlayDate khỏi response vì đây là API công khai. records null vẫn trả null. Trang hồ sơ đang hiện thẳng records.dayStreak nên không cần sửa page.t

## Cách kiểm thử

Từ typing-adventure/:
1. pnpm --filter @typing-adventure/game-engine exec vitest run day-streak daily-goal
2. pnpm --filter @typing-adventure/web exec vitest run day-streak public-profile-streak HistoryPanel records-store record-finished-game sessions-plausibility
3. TZ=UTC pnpm test và TZ=Asia/Ho_Chi_Minh pnpm test: đều qua, chứng tỏ kết quả không phụ thuộc múi giờ máy chạy.
4. pnpm typecheck, pnpm lint và pnpm build không có lỗi.
Kiểm tay nếu cần: trong localStorage key typingAdventure_records, đặt records.dayStreak = 5 và lastPlayDate về ba ngày trước, tải lại trang rồi mở Lịch sử: chuỗi hiện 0. Chơi một ván: chuỗi thành 1.

## Rủi ro

- Trùng file: records-store.ts với phiếu a3736719 (đã đặt after) và game-engine/src/index.ts với phiếu 5f96e98d (chỉ thêm export, dễ gộp). Nếu phiếu a3736719 có đọc dayStreak hoặc lastPlayDate ở server thì cần kiểm lại sau khi merge để không còn chỗ nào tính theo UTC.
- Dữ liệu cũ của khách trong localStorage lưu ngày UTC, không đủ thông tin để đổi. Bé có ván cuối trước 7 giờ sáng ngay trước khi cập nhật có thể bị đặt lại chuỗi một lần. Người đã đăng nhập không bị vì server lưu timestamp đầy đủ.
- Chuỗi từng bị tính sai trong DB không được tính lại; phiếu này chỉ sửa từ nay về sau.
- Người chơi ngoài múi giờ Việt Nam có dayStreak theo ngày Việt Nam, giống thử thách hằng ngày, nên có thể khác mục tiêu hằng ngày vốn theo giờ máy.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/lib/achievement-evidence.ts`
