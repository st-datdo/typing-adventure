# Giáo viên đặt độ chính xác tối thiểu cho lớp, chưa đạt thì bé gõ lại bài

## File thay đổi

- `docs/plans/20261225-nguong-chinh-xac-lop.md`
- `typing-adventure/packages/game-engine/src/accuracy-goal.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/accuracy-goal.test.ts`
- `typing-adventure/packages/db/prisma/schema.prisma`
- `typing-adventure/packages/db/prisma/migrations/20261225120000_classroom_min_accuracy/migration.sql`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/route.ts`
- `typing-adventure/apps/web/src/app/api/admin/classrooms/[id]/__tests__/classroom-min-accuracy.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/accuracy-goal/route.ts`
- `typing-adventure/apps/web/src/app/api/users/me/accuracy-goal/__tests__/accuracy-goal-route.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/classroom-min-accuracy.int.test.ts`
- `typing-adventure/apps/web/src/lib/api/classrooms.ts`
- `typing-adventure/apps/web/src/lib/api/index.ts`
- `typing-adventure/apps/web/src/components/admin/MinAccuracyField.tsx`
- `typing-adventure/apps/web/src/components/admin/__tests__/MinAccuracyField.test.tsx`
- `typing-adventure/apps/web/src/app/admin/classroom/[id]/page.tsx`
- `typing-adventure/apps/web/src/stores/accuracy-goal-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/accuracy-goal-store.test.ts`
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`
- `typing-adventure/apps/web/src/hooks/useAccuracyGoal.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/accuracy-goal-ui.test.tsx`
- `typing-adventure/apps/web/src/styles/game.css`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/accuracy-goal.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Luật xét đạt nằm trong game-engine: dưới ngưỡng là chưa đạt, bằng hoặc trên ngưỡng là đạt, ngưỡng 0 luôn đạt; bé ở nhiều lớp thì lấy ngưỡng cao nhất, không ở lớp nào thì 0. | Vitest accuracy-goal.test.ts: 89/90 chưa đạt, 90/90 đạt, 0/0 đạt; resolveMinAccuracy([]) = 0 và resolveMinAccuracy([0, 80, 90]) = 90. Đọc code xác nhận web gọi hàm engine, không tự so sánh lại. |
| AC-02 | Giáo viên của lớp xem và lưu được độ chính xác tối thiểu là số nguyên từ 0 đến 100 ở trang chi tiết lớp; lớp mới và lớp cũ mặc định là 0. | Test route: PATCH 0, 85, 100 trả 200; -1, 101, 85.5, chuỗi và JSON hỏng trả 400, không ghi DB. Integration test: lớp tạo không kèm giá trị có minAccuracy 0, PATCH rồi GET trả đúng giá trị mới. Test MinAccuracyField hiện giá trị đang lưu và nhãn. |
| AC-03 | Chỉ giáo viên sở hữu lớp đổi được ngưỡng. API đọc ngưỡng của bé cần đăng nhập và chỉ trả về con số minAccuracy. | Test PATCH: chưa đăng nhập 401, tài khoản USER 403, ADMIN khác không sở hữu lớp 404, và giá trị trong DB không đổi. Test GET /api/users/me/accuracy-goal: chưa đăng nhập 401; thành viên nhận data đúng bằng { minAccuracy }; người ngoài lớp nhận 0. |
| AC-04 | Màn giới thiệu bài học hiện mức cần đạt trước nút bắt đầu khi ngưỡng lớn hơn 0, và không hiện gì thêm khi ngưỡng là 0, ở cả tiếng Việt và tiếng Anh. | accuracy-goal-ui.test.tsx render LessonIntro với minAccuracy 90 và 0 cho cả vi, en; test lesson-intro-title.test.tsx sẵn có vẫn qua. |
| AC-05 | Khi chưa đạt trong chế độ bài học, màn kết quả hiện mức của bé, mức cần đạt và nút gõ lại đúng bài đó; sao và điểm vẫn hiện. Ngưỡng 0, đã đạt, hoặc chế độ khác thì màn kết quả như cũ. | accuracy-goal-ui.test.tsx render CelebrationModal với accuracy 80, ngưỡng 90, rồi các ca 90/90, 80/0 và mode classic; CelebrationModal.test.tsx sẵn có vẫn qua mà không phải sửa vì phiếu này. E2E bấm nút gõ lại thì vào lại cùng bài. |
| AC-06 | Lượt chưa đạt vẫn được lưu vào lịch sử, kỷ lục và server đúng một lần như lượt đạt. | E2E accuracy-goal.spec.ts giả lập phiên đăng nhập và API, gõ một bài dưới ngưỡng: có đúng một POST /api/sessions với accuracy của lượt đó, và lịch sử có thêm một dòng. |
| AC-07 | Sau 3 lần chưa đạt liên tiếp ở cùng một bài, bé thấy gợi ý và nút sang bài dễ hơn; đạt một lần thì đếm lại từ 0. Ở bài đầu tiên không có nút này mà có lời động viên, và menu vẫn chọn được mọi bài. | Vitest cho nextMissStreak, shouldSuggestEasier (2 chưa, 3 có) và easierLessonIndex (bài đầu trả null); test store đếm riêng từng bài và không đếm trùng cùng một result; test UI với missStreak 2, 3 và ở bài đầu tiên. |

## Vấn đề

Dự án đã có lớp học, nhưng README và CLAUDE.md không nhắc tới ngưỡng đạt do giáo viên đặt. Typing.com cho đặt độ chính xác và WPM tối thiểu, học sinh chưa đạt phải gõ lại; tính năng này thuộc gói trả phí. Ngược lại, tóm tắt đánh giá của phụ huynh về TypingClub chê cách chấm điểm cứng nhắc, nên ngưỡng phải tuỳ chọn và không gây nản.

## Cách làm

Phạm vi: ngưỡng chỉ áp dụng cho chế độ 'lesson' của màn gõ chính. Bài học hiện không bị khoá, nên "chưa đạt" chỉ đổi màn kết quả, không chặn menu hay bài khác. Giáo viên là ADMIN sở hữu lớp (teacherId), không thêm role mới. Không làm ngưỡng WPM.

0. Viết docs/plans/20261225-nguong-chinh-xac-lop.md theo _template.md, đánh dấu approved. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Engine: tạo packages/game-engine/src/accuracy-goal.ts, pure, export qua index.ts:
- MIN_ACCURACY_DEFAULT = 0, ACCURACY_MISS_LIMIT = 3.
- meetsAccuracyGoal(accuracy, minAccuracy): ngưỡng <= 0 thì luôn đạt, còn lại accuracy >= minAccuracy. Dùng result.accuracy đã làm tròn, đúng con số bé nhìn thấy.
- resolveMinAccuracy(values): lấy mức cao nhất, mảng rỗng trả 0 (bé ở nhiều lớp).
- nextMissStreak(streak, passed): đạt thì 0, chưa đạt thì +1.
- shouldSuggestEasier(streak): streak >= 3.
- easierLessonIndex(index): bài đứng trước, hoặc null ở bài đầu hay index sai. Nếu khi làm đã có curriculum.ts với thứ tự lộ trình thì lấy bài trước theo thứ tự đó, không chép lại thứ tự.

2. DB: Classroom thêm `minAccuracy Int @default(0)`. Migration viết tay: ALTER TABLE "Classroom" ADD COLUMN "minAccuracy" INTEGER NOT NULL DEFAULT 0. Nếu đã có migration mang timestamp muộn hơn thì đổi tên thư mục để nó đứng cuối. Chạy db:generate.

3. API:
- admin/classrooms/[id]/route.ts: GET trả thêm minAccuracy. Thêm PATCH: requireAdmin, bắt JSON hỏng trả 400, Zod safeParse { minAccuracy: số nguyên 0..100 }, rồi updateMany với where { id, teacherId: user.id }; count 0 trả 404. Trả ok({ minAccuracy }). Không sửa phần truy vấn phiên gần đây vì phiếu a84565d4 đang sửa.
- Tạo api/users/me/accuracy-goal/route.ts, GET: getSessionUser, null thì unauthorized(); findMany các lớp có members.some.userId = user.id, chỉ select minAccuracy; trả ok({ minAccuracy: resolveMinAccuracy(...) }). Không trả tên lớp hay dữ liệu người khác. Bọc try/catch.
- Tạo lib/api/classrooms.ts với updateCla

## Cách kiểm thử

Trong typing-adventure/, với DB của worktree:
1. pnpm install; pnpm --filter @typing-adventure/db db:generate; pnpm --filter @typing-adventure/db db:migrate.
2. pnpm typecheck; pnpm lint; pnpm test.
3. pnpm --filter @typing-adventure/web test:integration.
4. pnpm --filter @typing-adventure/web test:e2e accuracy-goal.
5. pnpm build, vì index.ts của engine có thêm export.
Thử tay: đăng nhập ADMIN, tạo lớp, thêm học sinh bằng email, đặt ngưỡng 90. Đăng nhập học sinh đó, chọn Bài học thứ hai: màn giới thiệu ghi 90%. Gõ sai nhiều để dưới 90%: màn kết quả hiện hai mức và nút gõ lại. Lặp đủ 3 lần: có nút sang bài dễ hơn. Đặt ngưỡng về 0 rồi mở lại bài: mọi thứ như cũ.

## Rủi ro

- Có schema.prisma và migration nên cần người xem trước khi mở PR. Cột mới có mặc định 0, không làm hỏng dữ liệu cũ; phải migrate trước khi chạy code mới. Phiếu 8ddc9d05 cũng sửa schema.prisma và thêm migration, cần giữ cả hai thay đổi khi gộp.
- Nhiều phiếu đang chạy cùng sửa GameEngine.tsx, useGameEngine.ts, LessonIntro.tsx, CelebrationModal.tsx, index.ts của engine, game.css và i18n (2712f854, 7a74aec6, c300e66a, 5f96e98d, 224f7cdb); a84565d4 sửa cùng route lớp học. Cần cập nhật nhánh mới nhất trước khi làm và chỉ thêm phần nhỏ.
- Hồ sơ con không có email, mà lớp hiện chỉ thêm thành viên bằng email, nên bé dùng hồ sơ con chưa nhận được ngưỡng. Đây là giới hạn sẵn có của lớp học, nằm ngoài phiếu này.
- Số lần chưa đạt chỉ giữ trong bộ nhớ, tải lại trang thì đếm lại từ đầu. Hậu quả chỉ là gợi ý đến muộn hơn, bé không bị kẹt.
- Ngưỡng 100% có thể gây nản; lời văn phải nhẹ nhàng, và bé luôn chuyển bài được.
