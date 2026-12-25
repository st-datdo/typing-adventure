# Lưu kết quả đua: gộp các lượt ghi tuần tự vào một transaction, tránh lưu dở dang

## File thay đổi

- `docs/plans/20261225-luu-ket-qua-dua-transaction.md`
- `typing-adventure/apps/web/src/lib/multiplayer/race-persistence.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/race-persistence.test.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/socket-gateway.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/race-persistence.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | AC-01: Khi một lượt ghi kết quả hỏng, saveRaceResult reject và DB không có thay đổi nào: phòng mới không được tạo, phòng đã có giữ nguyên status và kết quả cũ. | race-persistence.int.test.ts: lưu với một người có wpm 3_000_000_000, kiểm promise reject và không có RaceRoom mang mã đó; lặp lại với phòng RACING tạo sẵn có một kết quả cũ, kiểm status vẫn RACING và kết quả cũ không đổi. |
| AC-02 | AC-02: Với ván 4 người, phòng và kết quả được ghi trong một $transaction gồm đúng một raceRoom.upsert, một raceResult.deleteMany và một raceResult.createMany chứa đủ 4 dòng; không có lượt ghi nào ngoài transaction hoặc theo từng người. | race-persistence.test.ts: mock tx tách riêng với prisma gốc, đếm số lượt gọi và kiểm data của createMany có 4 dòng đúng roomId, userId, wpm, accuracy, position, finishTime. |
| AC-03 | AC-03: Gọi lại saveRaceResult với cùng mã phòng không tạo RaceRoom hay RaceResult trùng; mỗi người còn một dòng mang số liệu của lần lưu sau. | race-persistence.int.test.ts: lưu hai lần cùng mã với wpm khác nhau, kiểm có 1 phòng FINISHED, mỗi userId 1 dòng và wpm là của lần hai. |
| AC-04 | AC-04: Khi một người chơi không còn trong DB, kết quả của những người còn lại vẫn được lưu đủ với position gốc, phòng là FINISHED, và console.warn được gọi một lần không chứa userId. | race-persistence.int.test.ts: 3 người, người hạng 1 có userId không tồn tại; kiểm 2 dòng còn lại có position 2 và 3. Kiểm console.warn bằng spy. |
| AC-05 | AC-05: Khi không người chơi nào còn trong DB hoặc results rỗng, hàm kết thúc không lỗi và không mở transaction, không tạo phòng. | race-persistence.test.ts: findMany trả mảng rỗng, và trường hợp results rỗng; kiểm $transaction không được gọi. |
| AC-06 | AC-06 (MP-03): Khi lưu hỏng, race_end vẫn được phát đúng một lần và console.error được gọi đúng một lần với thông điệp chứa roomId. | socket-gateway.test.ts: test MP-03 với $transaction reject; các test hồi quy khác trong file vẫn xanh. |

## Vấn đề

saveRaceResult tìm phòng, tạo hoặc cập nhật phòng, rồi await upsert từng người chơi trong vòng lặp: ván 4 người mất 6 lượt gọi DB nối tiếp. Các lượt này không nằm trong transaction, nên nếu một lượt hỏng giữa chừng (ví dụ userId không còn trong DB) thì những người đứng sau mất kết quả, còn phòng đã được ghi FINISHED với dữ liệu thiếu. Lỗi chỉ được ghi ra console.

## Cách làm

Lưu ý chính: chỉ bọc transaction quanh code cũ thì một userId không còn trong DB sẽ làm cả phòng mất kết quả, tệ hơn hiện tại. Vì vậy phải lọc người chơi không còn tồn tại trước khi ghi, còn lỗi khác thì rollback toàn bộ.

1. Tạo `docs/plans/20261225-luu-ket-qua-dua-transaction.md` theo `_template.md`, đánh dấu approved. Ghi rõ MP-01 và MP-02 của plan `20261211-tach-luu-db-va-dem-nguoc-khoi.md` được thay cách kiểm (không còn findUnique/create/update và upsert từng người); MP-03 giữ nguyên. Không sửa plan cũ.

2. Viết test trước (commit `test:`), rồi sửa code ở commit riêng không đụng file test.

3. Sửa `race-persistence.ts`, giữ nguyên chữ ký `saveRaceResult(snapshot, results): Promise<void>` và type `RaceSnapshot`:
- `results` rỗng thì return như cũ.
- Trước transaction: một lượt `prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true } })`; giữ các kết quả có user tồn tại, KHÔNG đánh lại `position`.
- Nếu có người bị bỏ qua: `console.warn` một lần, chỉ ghi mã phòng và số người, không ghi userId. Nếu không còn ai hợp lệ: return, không tạo phòng.
- `prisma.$transaction(async (tx) => { ... })` gồm đúng 3 lượt, theo thứ tự: 
  a) `tx.raceRoom.upsert({ where: { code }, update: { status: 'FINISHED', endedAt }, create: { code, text, level, status: 'FINISHED', startedAt, endedAt }, select: { id: true } })`. Ghi phòng trước để khoá hàng, hai lượt lưu song song cùng mã sẽ xếp hàng;
  b) `tx.raceResult.deleteMany({ where: { roomId, userId: { in: các userId hợp lệ } } })`;
  c) `tx.raceResult.createMany({ data })`.
  Xoá rồi tạo giữ được nghĩa "lưu lại thì cập nhật số mới" của upsert cũ. Không dùng `skipDuplicates` thay cho bước b vì sẽ giữ số cũ.
- Không try/catch: lỗi lan ra để `finishRace` log.

4. `socket-gateway.ts` KHÔNG cần sửa: `finishRace` đã phát `race_end` trước rồi `.catch(console.error)`. 

5. Cập nhật mock DB trong `race-persistence.test.ts` và `socket-gateway.test.ts`: thêm `user.findMany` (trả về các id được hỏi), `$transaction` (gọi callbac

## Cách kiểm thử

Trong `typing-adventure/`: `pnpm install`, `pnpm --filter @typing-adventure/db db:generate`, và DB worktree đã migrate (schema wt_*).
- `pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer`
- `pnpm --filter @typing-adventure/web test:integration`
- `pnpm typecheck`, `pnpm lint` (0 error), `pnpm test`
- Đọc diff: `race-persistence.ts` không còn vòng lặp await, `socket-gateway.ts` và `schema.prisma` không đổi.

## Rủi ro

- Transaction làm mọi kết quả cùng mất nếu có lỗi thật (DB sập, dữ liệu sai kiểu); đây là chủ ý, lỗi được log và phiếu này không thêm cơ chế thử lại.
- User bị xoá đúng lúc giữa bước lọc và createMany vẫn gây lỗi khoá ngoại và rollback; rất hiếm, chấp nhận.
- Lưu lại cùng phòng sẽ đổi id và createdAt của RaceResult do xoá rồi tạo; không có bảng nào tham chiếu RaceResult.
- Mã phòng chỉ được đảm bảo không trùng trong bộ nhớ, nên mã trùng với một ván cũ trong DB vẫn ghi vào phòng cũ như hiện nay; ngoài phạm vi.
- socket-gateway.test.ts trùng với phiếu dcb6c34f nên cần làm sau; phiếu e5523c25 sửa gateway nhưng phiếu này không đụng file đó.
- Test tích hợp cần Postgres; không có DB thì AC-01, AC-03, AC-04 chưa được kiểm thật.
