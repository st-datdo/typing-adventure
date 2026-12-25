# Thanh chỉ số và file CSV của lớp hiện chuỗi ngày đã đứt vì bỏ qua currentDayStreak

## File thay đổi

- `docs/plans/20261225-chuoi-ngay-stats-bar-csv.md`
- `typing-adventure/apps/web/src/components/game/StatsBar.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/StatsBar-day-streak.test.tsx`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/export/route.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/export/__tests__/classroom-export.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | StatsBar hiện 0 ngày khi lastPlayDate cách hôm nay (theo giờ Việt Nam) từ 2 ngày trở lên hoặc là null, dù records.dayStreak lớn hơn 0. | StatsBar-day-streak.test.tsx: giờ hệ thống 2026-12-23T23:00:00Z (ngày 24 ở Việt Nam), dayStreak 5; lastPlayDate 2026-12-22, 2026-12-17 và null đều cho thẻ stat-streak giá trị 0 kèm dayUnit. |
| AC-02 | StatsBar giữ nguyên chuỗi khi lastPlayDate là hôm nay hoặc hôm qua theo giờ Việt Nam. | Cùng file test và cùng giờ hệ thống: lastPlayDate 2026-12-24 và 2026-12-23 đều cho giá trị 5 kèm dayUnit. |
| AC-03 | Cột Day Streak trong CSV là 0 với học sinh có ngày chơi cuối cách hôm nay từ 2 ngày trở lên, và giữ nguyên chuỗi với học sinh chơi hôm nay hoặc hôm qua theo giờ Việt Nam. | classroom-export.test.ts: giờ hệ thống 2026-12-23T23:00:00Z, các học sinh có dayStreak 5; lastPlayDate 2026-12-22T16:59:00Z cho 0, còn 2026-12-22T17:00:00Z và 2026-12-23T18:00:00Z cho 5. |
| AC-04 | Cột Last Played trong CSV ghi ngày theo giờ Việt Nam: ván chơi lúc 06:00 ngày 10 giờ Việt Nam ghi là ngày 10. | classroom-export.test.ts: lastPlayDate 2026-12-09T23:00:00Z cho cột Last Played là 2026-12-10. |
| AC-05 | Học sinh chưa có bản ghi UserRecord vẫn có dòng CSV với Day Streak 0 và Last Played là Never; dòng tiêu đề và thứ tự cột không đổi. | classroom-export.test.ts: một thành viên không có record; so nguyên dòng của học sinh đó và so dòng tiêu đề với chuỗi hiện tại. |
| AC-06 | StatsBar.tsx và export/route.ts đều gọi currentDayStreak và getDailyKey import từ @typing-adventure/game-engine; không còn toISOString hay phép so ngày tự viết ở hai file này. | Đọc diff và tìm currentDayStreak, getDailyKey, toISOString trong hai file; packages/game-engine không có thay đổi. |

## Vấn đề

game-engine có currentDayStreak để trả 0 khi bé đã nghỉ quá một ngày. HistoryPanel và API hồ sơ dùng hàm này, nhưng StatsBar in thẳng records.dayStreak và API xuất CSV của lớp in thẳng record.dayStreak. Bé nghỉ một tuần vẫn thấy chuỗi cũ trên màn chơi, trong khi bảng Lịch sử báo 0. CSV còn cắt ngày chơi cuối theo UTC (toISOString) thay vì getDailyKey, nên ván chơi trước 7 giờ sáng giờ Việt Nam bị ghi lùi một ngày.

## Cách làm

Đã đối chiếu code: StatsBar.tsx dòng 98 in thẳng records.dayStreak; export/route.ts dòng 63-66 in thẳng record.dayStreak và cắt ngày bằng toISOString. HistoryPanel và GET /api/users/[id] đã làm đúng, dùng làm mẫu. Hai hàm currentDayStreak, getDailyKey đã được export từ @typing-adventure/game-engine, không cần sửa engine.

1. Viết plan docs/plans/20261225-chuoi-ngay-stats-bar-csv.md theo _template.md, trạng thái approved.

2. Commit `test:` trước, gồm hai file test mới và phải đỏ với code cũ:
- StatsBar-day-streak.test.tsx: theo mẫu components/history/__tests__/HistoryPanel.test.tsx (vi.hoisted + vi.mock records-store và settings-store, fake timer, renderToStaticMarkup). Bắt buộc mock store vì zustand trả state khởi tạo khi render tĩnh, setState không có tác dụng. Mock settings có lang 'vi', ageGroup null; mock records có dayStreak, lastPlayDate, bestWpm {easy, medium, hard}. gameState lấy từ createInitialState như game-chrome.test.tsx. Đọc stat-value nằm trong thẻ stat-streak, so với `${n} ${t('vi','dayUnit')}`.
- classroom-export.test.ts: gọi thẳng GET của route, mock '@typing-adventure/db' (classroom.findFirst, userRecord.findMany) và '@/lib/admin-guard' (requireAdmin trả { user: { id }, error: null }), theo mẫu users/[id]/__tests__/public-profile-streak.test.ts. Dùng vi.useFakeTimers({ toFake: ['Date'] }) + setSystemTime. Đọc body bằng res.text(), tách dòng và cột.

3. Commit `fix:`, không sửa file test:
- StatsBar.tsx: import currentDayStreak, getDailyKey; tính dayStreak = currentDayStreak(records.dayStreak, records.lastPlayDate, getDailyKey(new Date())) khi render như HistoryPanel; thẻ stat-streak dùng giá trị này. Không đổi nhãn, class, tooltip hay useEffect đồng hồ.
- export/route.ts: tính today = getDailyKey(new Date()) một lần trước vòng lặp; với mỗi học sinh, lastPlayDay = record?.lastPlayDate ? getDailyKey(record.lastPlayDate) : null; streak = currentDayStreak(record?.dayStreak ?? 0, lastPlayDay, today); cột Last Played = lastPlayDay ?? 'Never'. Giữ nguyê

## Cách kiểm thử

Trong typing-adventure/:
1. pnpm --filter @typing-adventure/web exec vitest run StatsBar-day-streak classroom-export game-chrome HistoryPanel
2. TZ=UTC pnpm test và TZ=Asia/Ho_Chi_Minh pnpm test: đều qua.
3. pnpm typecheck và pnpm lint: 0 error.
4. Kiểm tay nếu chạy được app: trong localStorage key typingAdventure_records, đặt dayStreak 5 và lastPlayDate cách đây một tuần, tải lại màn chơi; StatsBar và bảng Lịch sử đều báo 0 ngày.

## Rủi ro

- Rủi ro thấp: chỉ đổi giá trị hiển thị, không ghi lại DB hay localStorage.
- Bé đã nghỉ sẽ thấy 0 ngày cho tới khi xong ván đầu tiên, lúc đó chuỗi thành 1; đây là hành vi đúng, khớp với HistoryPanel.
- Test phụ thuộc thời gian: phải cố định giờ hệ thống và trả lại đồng hồ thật sau mỗi test.
- Cột Last Active ở trang chi tiết lớp vẫn theo múi giờ trình duyệt, nên có thể lệch với CSV nếu giáo viên mở máy ở múi giờ khác Việt Nam; không xử lý trong phiếu này.
- Không trùng file với phiếu đang chạy nào. Phiếu báo cáo phụ huynh có sửa HistoryPanel.tsx nhưng phiếu này chỉ đọc file đó.
