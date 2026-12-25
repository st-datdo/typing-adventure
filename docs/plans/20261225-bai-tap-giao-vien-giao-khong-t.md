# Bài tập giáo viên giao không tới học sinh, và chế độ words/sentences không có trong game

## File thay đổi

- `docs/plans/20261225-bai-tap-toi-hoc-sinh.md`
- `typing-adventure/packages/game-engine/src/assignment.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/assignment.test.ts`
- `typing-adventure/packages/db/prisma/schema.prisma`
- `typing-adventure/packages/db/prisma/migrations/20261225140000_assignment_lesson_index/migration.sql`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/lib/assignment-schema.ts`
- `typing-adventure/apps/web/src/lib/assignment-deadline.ts`
- `typing-adventure/apps/web/src/lib/__tests__/assignment-deadline.test.ts`
- `typing-adventure/apps/web/src/lib/api/assignments.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/app/api/assignments/route.ts`
- `typing-adventure/apps/web/src/app/api/assignments/__tests__/assignments-route.test.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/assignments/route.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/assignments/__tests__/assignment-create.test.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/assignments.int.test.ts`
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`
- `typing-adventure/apps/web/src/components/admin/AssignmentForm.tsx`
- `typing-adventure/apps/web/src/components/admin/__tests__/AssignmentForm.test.tsx`
- `typing-adventure/apps/web/src/components/layout/AssignmentField.tsx`
- `typing-adventure/apps/web/src/components/layout/__tests__/AssignmentField.test.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/styles/ui.css`
- `typing-adventure/apps/web/e2e/assignments.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | GET /api/assignments trả 401 khi chưa đăng nhập. Khi đăng nhập, chỉ trả bài của các lớp người đó là thành viên, không có bài của lớp khác, không lộ inviteCode hay email; page/limit sai trả 400. | assignments-route.test.ts (mock) kiểm 401, 400 và các trường trả về; assignments.int.test.ts tạo hai lớp, một học sinh chỉ thuộc một lớp, kiểm danh sách và meta total/page/limit. |
| AC-02 | POST giao bài chỉ nhận classic, lesson, timeAttack, challenge; words và sentences bị trả 400. Bài lesson thiếu lessonIndex hoặc ngoài khoảng bị trả 400, hợp lệ thì lưu đúng chỉ số; chế độ khác lưu lessonIndex null. | assignment-create.test.ts chạy từng trường hợp và kiểm dữ liệu truyền vào prisma.assignment.create; assignment.test.ts của game-engine kiểm isAssignmentMode và isLessonIndex ở hai biên. |
| AC-03 | Migration thêm cột lessonIndex, chuyển words và sentences thành classic, đặt lessonIndex = 0 cho bài lesson cũ, không mất dòng nào. | assignments.int.test.ts chèn các dòng kiểu cũ của riêng test, chạy các câu UPDATE đọc từ migration.sql trong transaction rồi kiểm kết quả; chạy db:migrate trên DB local không lỗi. |
| AC-04 | Form giao bài của giáo viên chỉ có bốn chế độ hợp lệ. Chọn Lesson thì hiện danh sách bài học và gửi đúng index gốc; lưu lỗi thì form giữ nội dung và hiện lỗi. | AssignmentForm.test.tsx kiểm các option và select bài học; assignments.spec.ts chặn API trả lỗi rồi kiểm form còn nội dung, hoặc QC đọc luồng xử lý lỗi nếu không có tài khoản admin để chạy. |
| AC-05 | Học sinh đã đăng nhập mở menu chơi thấy từng bài với tên, mức độ và hạn; bài trễ có nhãn quá hạn, bài hạn hôm nay thì không. Khách không thấy mục này và không có request tới /api/assignments. | AssignmentField.test.tsx kiểm nội dung hiển thị; assignment-deadline.test.ts kiểm hôm qua, hôm nay, ngày mai và không có hạn; assignments.spec.ts mock session và API, đếm request khi là khách. |
| AC-06 | Bấm một bài thì menu đóng và ván mở đúng chế độ, mức độ và bài học, không dùng gói từ đang chọn. Bài có chế độ bị khoá theo tuổi hoặc mục tiêu ngày thì nút disabled và có dòng lý do. | assignments.spec.ts bấm bài lesson mức hard rồi kiểm màn giới thiệu đúng bài và level trong settings là hard; AssignmentField.test.tsx kiểm trạng thái disabled với nhóm kid và khi lockGamesUntilGoal bật. |
| AC-07 | Mọi chữ mới có khoá ở cả vi.ts và en.ts và đổi theo ngôn ngữ đang chọn; typecheck, lint và toàn bộ test cũ vẫn qua. | AssignmentField.test.tsx render cả vi và en; chạy pnpm typecheck, pnpm lint, pnpm test và e2e kr-sidenav.spec.ts. |

## Vấn đề

Giáo viên tạo được bài tập trong lớp, nhưng route bài tập chỉ có POST cho admin và danh sách chỉ trả về ở API chi tiết lớp, cũng chỉ dành cho admin. Trong danh sách route và trang của app không có chỗ nào để học sinh xem bài được giao; menu chơi cũng không có mục này. Form và schema dùng gameMode là words, sentences, lesson, trong khi GameMode của game-engine là classic, lesson, timeAttack, challenge. Vì vậy hai trong ba lựa chọn không mở được ván tương ứng. Bài tập loại lesson cũng không lưu là bài học nào.

## Cách làm

Đọc lại code hiện tại trước khi sửa: các phiếu đang chạy cũng sửa SideNav, GameEngine, trang lớp, schema.prisma và i18n. Giữ nguyên phần họ thêm.

0. Viết `docs/plans/20261225-bai-tap-toi-hoc-sinh.md` theo `_template.md`, đánh dấu `approved`. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment vào code.

1. game-engine: tạo `src/assignment.ts` (thuần, có test, export ở index.ts):
- `ASSIGNMENT_MODES = ['classic','lesson','timeAttack','challenge'] as const satisfies readonly GameMode[]`, type `AssignmentMode`. Không lấy toàn bộ GameMode, vì phiếu 4193c2de có thể thêm chế độ không giao được.
- `isAssignmentMode(value: string)`.
- `isLessonIndex(value: number)`: số nguyên từ 0 tới `LESSONS.length - 1`.

2. DB: `Assignment` thêm `lessonIndex Int?`. Tạo migration `20261225140000_assignment_lesson_index`; nếu đã có migration mang timestamp lớn hơn thì đổi tên để chạy sau cùng. SQL gồm:
- `ALTER TABLE "Assignment" ADD COLUMN "lessonIndex" INTEGER;`
- UPDATE `gameMode` từ `words` và `sentences` sang `classic`.
- UPDATE các dòng `lesson` có `lessonIndex` NULL thành 0 (bài đầu, vì dữ liệu cũ không ghi bài nào).
Không xoá dòng nào, không đổi `updatedAt`.

3. Tạo `lib/assignment-schema.ts` chứa Zod schema để route POST admin dùng:
- `gameMode` là `z.enum(ASSIGNMENT_MODES)`, `level` như cũ, giữ luật `title` và `deadline` hiện có.
- `lessonIndex` tuỳ chọn; bắt buộc và phải qua `isLessonIndex` khi `gameMode` là `lesson`; chế độ khác thì lưu null.
- Route POST lưu và trả `lessonIndex`. Body không phải JSON trả 400. GET chi tiết lớp trả thêm `lessonIndex`.

4. API học sinh: `GET /api/assignments` (`app/api/assignments/route.ts`):
- `getSessionUser()` null thì `unauthorized()`.
- Validate `page` (mặc định 1) và `limit` (mặc định 20, tối đa 100) bằng Zod `safeParse`.
- `where: { classroom: { members: { some: { userId: user.id } } }, gameMode: { in: [...ASSIGNMENT_MODES] } }`, `orderBy` theo `createdAt` desc rồi `id` desc, kèm `count`.
- Chỉ select

## Cách kiểm thử

Trong `typing-adventure/`:
1. `pnpm --filter @typing-adventure/db db:generate`, rồi `pnpm --filter @typing-adventure/db db:migrate` trên DB local.
2. `pnpm typecheck`, `pnpm lint`, `pnpm test`.
3. `pnpm --filter @typing-adventure/web test:integration`.
4. `pnpm --filter @typing-adventure/web test:e2e assignments.spec.ts kr-sidenav.spec.ts`.
5. Thử tay với `pnpm dev`: đăng nhập admin, tạo lớp, thêm một học sinh bằng email, giao một bài Lesson mức Hard có hạn. Đăng nhập học sinh (nhóm tuổi big), mở menu, thấy bài, bấm vào thì mở đúng bài học và mức độ. Đăng nhập một tài khoản ngoài lớp: không thấy bài.

## Rủi ro

- Có sửa schema.prisma và thêm migration nên cần người xem trước khi mở PR. Không tránh được vì phải lưu chỉ số bài học và chuyển dữ liệu cũ.
- `sentences` không có chế độ tương đương nên chuyển thành `classic`; bài lesson cũ không ghi bài nào nên về bài đầu tiên. Bản gốc của hai giá trị này không khôi phục được sau migration.
- lessonIndex phụ thuộc thứ tự mảng LESSONS: bài học mới phải thêm vào cuối, chèn giữa sẽ làm lệch bài đã giao.
- Dễ xung đột với các phiếu đang sửa SideNav, GameEngine, trang lớp, i18n và lib/api/index.ts (nhất là 224f7cdb, 0a00dbc1, 3af7c674, e8967e7f, ec7abb41, bbfbf833). Cần rebase và giữ phần của họ.
- Bé nhóm little vào LittleMode nên chưa thấy bài tập; nhóm kid thấy bài timeAttack và challenge nhưng không bấm được.
