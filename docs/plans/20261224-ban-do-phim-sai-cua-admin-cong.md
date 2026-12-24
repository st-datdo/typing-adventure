# Bản đồ phím sai của admin: cộng lỗi trong DB thay vì tải tới 10.000 JSON về Node

## File thay đổi

- `docs/plans/20261224-ban-do-phim-sai-gop-trong-db.md`
- `typing-adventure/apps/web/src/lib/mistake-heatmap-query.ts`
- `typing-adventure/apps/web/src/app/api/analytics/mistake-heatmap/route.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/mistake-heatmap.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | API chỉ đọc về Node các dòng đã gộp theo phím (key, total), không còn đọc mistakeMap của từng phiên và không còn giới hạn 10.000 phiên. | Đọc route.ts và mistake-heatmap-query.ts: không còn gameSession.findMany, MAX_SESSIONS hay vòng cộng theo phiên; câu SQL có SUM và GROUP BY theo key, không có LIMIT. |
| AC-02 | Với hơn 10.000 phiên trong kỳ, tổng lỗi tính đủ mọi phiên. | Integration test chèn 10.001 phiên theo lô (createMany), mỗi phiên có 1 lỗi ở phím chứa runId và createdAt trong kỳ; gọi GET, giá trị phím đó bằng đúng 10001. |
| AC-03 | mistakeMap không phải object (mảng, chuỗi, số, JSON null) và giá trị không phải số (chuỗi số, boolean, null, object) bị bỏ qua, không gây lỗi; các giá trị số khác trong cùng phiên vẫn được cộng. | Integration test chèn từng dạng dữ liệu hỏng kèm phiên hợp lệ (JSON null dùng Prisma.JsonNull), kết quả chỉ gồm các giá trị số hợp lệ. |
| AC-04 | Kết quả bằng cách cộng cũ trên cùng dữ liệu mẫu, gồm phím chữ, chữ hoa, số, ký hiệu (nháy đơn, nháy kép, gạch chéo ngược), dấu cách, ký tự có dấu, số 0 và số lẻ. | Integration test đọc lại các phiên mẫu, cộng bằng safeMistakeMap như code cũ rồi so toEqual với sumMistakesByKey; số lẻ chọn loại biểu diễn đúng ở nhị phân như 0.5 và 1.25. |
| AC-05 | Mốc bắt đầu kỳ tính cả phiên đúng tại mốc, bỏ phiên trước mốc 1ms và không lệ thuộc TimeZone của phiên DB; daily, weekly, monthly và all giữ khoảng thời gian như cũ. | Integration test chạy với TimeZone Asia/Ho_Chi_Minh, so phiên tại since-1ms, since, since+1ms; gọi GET từng period với các phiên cách nay 2, 8, 40 và 400 ngày. |
| AC-06 | Phản hồi giữ dạng { success: true, data: { phím: số } }, giá trị là number, kỳ không có lỗi trả data rỗng; người chưa đăng nhập nhận 401, user không phải admin nhận 403; page.tsx không đổi. | Integration test GET với admin kiểm typeof giá trị là number và không có meta, GET với không user và user thường kiểm status; gọi sumMistakesByKey với kỳ không có phiên nào được {}. Xem diff không có heatmap/page.tsx. |
| AC-07 | Giá trị lỗi rất lớn do client gửi không làm câu truy vấn lỗi, các phím khác vẫn có số đúng. | Integration test chèn hai phiên có cùng phím giá trị 1e308 và một phím thường; sumMistakesByKey không ném lỗi và phím thường đúng tổng. |

## Vấn đề

GET /api/analytics/mistake-heatmap tải mistakeMap của tối đa 10.000 phiên rồi cộng từng phím bằng JavaScript ở mỗi lần mở trang hoặc đổi kỳ. Khi kỳ có hơn 10.000 phiên, phần cũ bị cắt mà API và giao diện không báo, nên tổng lỗi và top phím sai bị thiếu. Kết quả cuối chỉ là một bảng nhỏ theo phím.

## Cách làm

1. Viết docs/plans/20261224-ban-do-phim-sai-gop-trong-db.md theo _template.md, trạng thái approved, liệt kê đủ file. Commit `test:` trước `feat:`; commit `feat:` không sửa file test.

2. Tạo apps/web/src/lib/mistake-heatmap-query.ts, theo mẫu lib/leaderboard-query.ts, export `sumMistakesByKey(since: Date): Promise<Record<string, number>>`. Dùng `prisma.$queryRaw<{ key: string; total: string }[]>` có tham số:
   SELECT e.key AS key, SUM((e.value #>> '{}')::numeric)::text AS total
   FROM "GameSession" s
   CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(s."mistakeMap") = 'object' THEN s."mistakeMap" ELSE '{}'::jsonb END) AS e(key, value)
   WHERE s."createdAt" >= CAST(${since.toISOString()}::text AS timestamp) AND jsonb_typeof(e.value) = 'number'
   GROUP BY e.key
   ORDER BY SUM((e.value #>> '{}')::numeric) DESC, e.key COLLATE "C"
   Lưu ý:
   - CASE phải nằm trong đối số jsonb_each; chỉ lọc ở WHERE thì Postgres vẫn có thể gọi jsonb_each trên mảng/scalar và báo lỗi.
   - Khi viết `'{}'` trong template literal không có dấu $ đứng trước nên không bị nội suy.
   - Cộng bằng numeric rồi trả text, đổi bằng Number() ở Node. Không cast int/float8: số lẻ sẽ sai và số rất lớn (schema POST /sessions cho phép mọi number) sẽ làm câu SQL lỗi tràn, hỏng cả trang.
   - So createdAt đúng kiểu CAST ở trên để không lệ thuộc TimeZone của phiên DB.
   - Gom các dòng thành object bằng vòng lặp gán; không thêm LIMIT.

3. Sửa route.ts: giữ requireAdmin, cách tính startDate của từng period, `ok(aggregate)` và lỗi 500 hiện có; bỏ findMany, MAX_SESSIONS và vòng cộng, thay bằng `ok(await sumMistakesByKey(startDate))`. Không thêm meta.

4. Giữ nguyên lib/mistake-map.ts: test DC-02 đọc file này và integration test mới dùng safeMistakeMap làm chuẩn so sánh. Không sửa heatmap/page.tsx.

5. Không sửa schema.prisma hay thêm migration: index createdAt đã nằm trong phiếu 8ddc9d05 đang chạy.

6. Tạo integration test theo khuôn leaderboard-query.int.test.ts: prefix user riêng theo runId, dọn ở aft

## Cách kiểm thử

Từ typing-adventure/, trong worktree có Postgres và schema wt_* đã migrate:
- pnpm --filter @typing-adventure/web test:integration (file mistake-heatmap.int.test.ts cùng các file cũ đều pass)
- pnpm typecheck, pnpm lint (0 lỗi), pnpm test
Kiểm tay nếu có thể: chạy pnpm dev, đăng nhập admin, mở /admin/heatmap, đổi bốn kỳ, thấy tổng lỗi, top phím và bàn phím vẫn hiển thị như trước.

## Rủi ro

- Postgres vẫn phải quét và mở JSON của mọi phiên trong kỳ; kỳ "all" (365 ngày) có thể chậm khi bảng lớn. Index createdAt ở phiếu 8ddc9d05 giúp các kỳ ngắn; hai phiếu không sửa chung file nên không cần chờ nhau.
- Gọi jsonb_each trên mistakeMap không phải object sẽ làm cả API trả 500, nên phải giữ CASE trong đối số và có test.
- Số liệu có thể tăng so với trước khi kỳ có hơn 10.000 phiên; đó là kết quả đúng.
- Khi các phím bằng số lỗi, thứ tự trong top 5 có thể khác trước vì giờ xếp theo tên phím thay vì theo phiên mới nhất.
- Tổng số lẻ có thể khác cách cộng float cũ ở chữ số cuối, do numeric cộng chính xác.
- Test 10.001 phiên cần chèn theo lô và dọn sạch để không vượt timeout 20 giây hay ảnh hưởng test khác.
