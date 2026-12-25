# Báo cáo tiến bộ một trang cho phụ huynh, in hoặc lưu PDF từ trình duyệt

## File thay đổi

- `docs/plans/20261225-bao-cao-phu-huynh.md`
- `typing-adventure/packages/game-engine/src/progress-report.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/progress-report.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/lib/progress-report-query.ts`
- `typing-adventure/apps/web/src/lib/report-access.ts`
- `typing-adventure/apps/web/src/lib/api/reports.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/app/api/reports/progress/route.ts`
- `typing-adventure/apps/web/src/app/api/reports/progress/__tests__/progress-report-route.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/progress-report.int.test.ts`
- `typing-adventure/apps/web/src/app/report/page.tsx`
- `typing-adventure/apps/web/src/components/report/ProgressReport.tsx`
- `typing-adventure/apps/web/src/components/report/__tests__/ProgressReport.test.tsx`
- `typing-adventure/apps/web/src/components/history/HistoryPanel.tsx`
- `typing-adventure/apps/web/src/components/profiles/ChildManager.tsx`
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`
- `typing-adventure/apps/web/src/styles/report.css`
- `typing-adventure/apps/web/src/styles/globals.css`
- `typing-adventure/apps/web/src/styles/certificate.css`
- `typing-adventure/apps/web/e2e/progress-report.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Trang /report có lựa chọn 7 ngày và 30 ngày, mặc định 7. Đổi lựa chọn thì số liệu đổi theo kỳ đó. API chỉ nhận days là 7 hoặc 30, giá trị khác trả 400. | E2E progress-report.spec.ts với API giả trả số khác nhau cho 7 và 30: bấm từng nút, kiểm số hiển thị và aria-pressed. Unit test route: days=8 và days=abc trả 400, bỏ days thì dùng 7. |
| AC-02 | Báo cáo hiện đúng số ván, số ngày luyện, WPM trung bình, độ chính xác trung bình và chênh lệch của từng số so với kỳ liền trước. Ngày tính theo giờ Việt Nam, kỳ này gồm cả hôm nay. | Vitest engine progress-report.test.ts cho trung bình theo ván, làm tròn, biên hai kỳ 7 và 30 ngày. Test tích hợp progress-report.int.test.ts với ván lúc 16:59:59Z và 17:00:00Z rơi vào hai ngày VN khác nhau, và ván ngoài hai kỳ không được tính. |
| AC-03 | Kỳ này không có ván thì chỉ hiện lời nhắn, không có bốn số và nút in. Kỳ trước không có ván thì hiện lời nhắn thay cho chênh lệch. Không nơi nào hiện NaN, null, undefined hoặc Infinity. | Vitest engine với mảng rỗng và chỉ có một kỳ. ProgressReport.test.tsx render hai trường hợp này ở cả vi và en, kiểm lời nhắn và không có các chuỗi lỗi trên. |
| AC-04 | Người dùng xem được báo cáo của mình, phụ huynh xem được của con mình, giáo viên (ADMIN) xem được của học sinh trong lớp mình dạy. Bé xem bé khác kể cả anh chị em, ADMIN không dạy lớp đó và id không tồn tại đều nhận cùng một phản hồi 404. Chưa đăng nhập nhận 401. Phản hồi không chứa email. | Test tích hợp progress-report.int.test.ts tạo phụ huynh, hai con, hai giáo viên, một lớp và gọi GET cho từng trường hợp, so status và body. Unit test route cho 401 và lỗi DB trả 500 với thông báo chung. |
| AC-05 | Bấm nút in gọi hộp in của trình duyệt. Bản in báo cáo vừa đúng một trang A4 dọc, chỉ có nội dung báo cáo, không có thanh trên, nút hay nền trang trí, và chữ đọc được khi đang dùng theme tối. | E2E: thay window.print bằng hàm đếm rồi bấm nút. Gọi page.pdf({ preferCSSPageSize: true }), kiểm PDF có 1 trang, khổ khoảng 595x842pt. emulateMedia print ở theme tối: .progress-report hiện, topbar và nút ẩn, nền trắng chữ tối. |
| AC-06 | Giấy khen /typing-test/certificate vẫn in được như trước: một trang A4 ngang, chỉ có giấy khen. | E2E: đặt sẵn kết quả bài kiểm tra trong localStorage, mở trang giấy khen, page.pdf ra 1 trang khổ khoảng 842x595pt; với emulateMedia print thì .certificate hiện và nút in ẩn. |
| AC-07 | Trang báo cáo và các link mới ở Lịch sử, Quản lý hồ sơ con hiện đủ tiếng Việt và tiếng Anh theo ngôn ngữ đang chọn. Mỗi học sinh trong trang chi tiết lớp có link mở đúng báo cáo của em đó. | ProgressReport.test.tsx render vi và en, kiểm nhãn theo từng ngôn ngữ và các khoá report* khác tên khoá. pnpm typecheck kiểm khoá. E2E hoặc đọc code: link trỏ tới /report và /report?student=<id>. |

## Vấn đề

README có lịch sử chơi và biểu đồ WPM, nhưng không nhắc tới bản tóm tắt để đưa cho phụ huynh. Typing Pal có báo cáo riêng cho phụ huynh gồm tốc độ, độ chính xác, số hoạt động đã hoàn thành và mức độ sử dụng, coi đây là cách kéo phụ huynh vào việc học của con.

## Cách làm

Viết docs/plans/20261225-bao-cao-phu-huynh.md từ _template.md, đánh dấu approved rồi mới sửa code. Commit `test:` trước `feat:`. Không thêm comment, dependency hay migration.

1. Game-engine, file mới progress-report.ts (pure, export qua index.ts):
- REPORT_PERIODS = [7, 30].
- Kiểu ReportDayRow { date, games, wpmTotal, accuracyTotal }.
- getReportRange(todayKey, days): kỳ này gồm `days` ngày lịch, tính cả hôm nay; kỳ trước là `days` ngày liền trước. Trả ngày đầu và ngày cuối của từng kỳ.
- buildProgressReport(rows, todayKey, days): trả { days, from, to, current, previous, delta }. current và previous gồm games, activeDays, avgWpm, avgAccuracy. Trung bình tính theo ván (tổng / số ván) rồi làm tròn; kỳ không có ván thì avgWpm và avgAccuracy là null. delta là hiệu các số đã làm tròn để khớp số hiển thị; delta = null khi một trong hai kỳ không có ván. Bỏ qua dòng ngoài hai kỳ.
- Ngày theo giờ Việt Nam: dùng lại getDailyKey và DAILY_TZ_OFFSET_MINUTES của daily.ts, không viết lại luật múi giờ.

2. Truy vấn, file mới apps/web/src/lib/progress-report-query.ts: $queryRaw theo mẫu lib/admin-stats-query.ts, lọc userId và khoảng createdAt (đổi mốc nửa đêm giờ VN sang UTC, truyền dạng CAST text AS timestamp), GROUP BY ngày sau khi cộng 7 giờ. Tối đa 60 dòng, không tải từng ván về Node.

3. Quyền, file mới apps/web/src/lib/report-access.ts: findReportStudent(viewer, studentId) trả { id, name, avatar } hoặc null. Cho xem khi thoả một trong ba:
- studentId là chính viewer.
- Học sinh có parentId === viewer.id (phụ huynh xem hồ sơ con). KHÔNG dùng householdIdOf, vì như vậy anh chị em sẽ xem được của nhau.
- Viewer có role ADMIN đọc từ DB và có ClassroomMember của học sinh đó trong lớp có teacherId === viewer.id. ADMIN không dạy lớp đó thì không được xem.

4. API GET /api/reports/progress?days=7|30&student=<id tuỳ chọn>: getSessionUser, null thì unauthorized(). Zod safeParse query, days chỉ nhận 7 hoặc 30, mặc định 7. Bỏ student thì là chính mình. Không có quyền và không tồn tại đều

## Cách kiểm thử

Trong typing-adventure/, nạp ../.wt-env và chạy Postgres local:
1. pnpm --filter @typing-adventure/game-engine exec vitest run progress-report
2. pnpm test, pnpm typecheck, pnpm lint, pnpm build
3. pnpm --filter @typing-adventure/web test:integration
4. pnpm --filter @typing-adventure/web test:e2e e2e/progress-report.spec.ts (giả /api/auth/session và API báo cáo theo mẫu mockApi trong achievements-sync.spec.ts)
5. Thử tay: đăng nhập, chơi vài ván, mở Lịch sử rồi Báo cáo, đổi 7/30 ngày, đổi ngôn ngữ, xem trước bản in ở theme sáng và tối. Mở /typing-test/certificate và xem trước bản in để chắc giấy khen không hỏng.

## Rủi ro

- CSS in: luật print và @page của giấy khen là toàn cục. Sửa sai sẽ làm bản in báo cáo trắng hoặc hỏng giấy khen, nên có tiêu chí hồi quy riêng. Named page có thể sinh trang trắng đầu; phải kiểm bằng PDF thật. Trình duyệt cũ không hỗ trợ named page có thể in ngang.
- Quyền xem dữ liệu trẻ em: phiếu không nhắc tới tài khoản phụ huynh có hồ sơ con, plan cho phụ huynh xem con mình vì đó là người đọc chính.
- Lỗ có sẵn, ngoài phạm vi: GET /api/users/[id] và /api/users/[id]/sessions đang trả thành tích và ván gần đây cho bất kỳ ai có id; giáo viên có thể tự thêm người dùng vào lớp bằng email. Nên mở phiếu riêng.
- Số liệu chỉ gồm GameSession; ván chơi khi chưa đăng nhập, chế độ bé nhỏ và mini game không được tính. Trang có ghi chú điều này.
- Dễ xung đột với phiếu đang chạy: classroom/[id]/page.tsx (84760bba, đã đặt after), HistoryPanel.tsx (fe6c50fb), globals.css (6031b12f), index.ts của engine, vi.ts và en.ts (nhiều phiếu). Chỉ thêm dòng, không sắp xếp lại; rebase trước khi mở PR.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/.gitignore`, `typing-adventure/apps/web/src/styles/__tests__/report-print.test.ts`
