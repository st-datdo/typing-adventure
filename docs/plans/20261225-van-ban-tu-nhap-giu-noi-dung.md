# Plan: Văn bản tự nhập giữ nội dung người dùng gõ

Trạng thái: approved
Lesson/PR: phiếu "Văn bản tự nhập bị xoá chữ có dấu, số và dấu câu" (chi tiết và AC: `docs/plans/20261225-van-ban-tu-nhap-bi-xoa-chu-co.md`)

## Mục tiêu
- "Con mèo" thành bài "con meo"; chữ số và các dấu câu có trong bài học được giữ nguyên.
- Modal đếm từ, đếm ký tự và khoá nút Bắt đầu theo đúng bài sẽ gõ.
- Không làm: gõ có dấu kiểu Telex; giữ ký tự ngoài bài học như `( ) # %`; đổi cách tách từ của trò nghe chép.

## File thay đổi
- `docs/plans/20261225-van-ban-tu-nhap-bi-xoa-chu-co.md`: plan của PTL
- `docs/plans/20261225-van-ban-tu-nhap-giu-noi-dung.md`: file này
- `typing-adventure/packages/game-engine/src/custom-text.ts`: `cleanCustomText`, `getCustomTextInfo`
- `typing-adventure/packages/game-engine/src/engine.ts`: `createStateFromText` dùng `cleanCustomText`
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/custom-text.test.ts`: AC-01 đến AC-06
- `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts`: kỳ vọng mới, giữ số và dấu câu
- `typing-adventure/apps/web/src/components/game/CustomTextModal.tsx`: lấy số đếm và điều kiện bắt đầu từ engine
- `typing-adventure/apps/web/e2e/custom-text.spec.ts`: AC-01, AC-04, AC-05

## Interface chạm tới
- Export mới của game-engine: `cleanCustomText`, `getCustomTextInfo`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không có lỗi.
- `pnpm --filter @typing-adventure/web test:e2e custom-text.spec.ts`: đạt hết, cần trình duyệt.

## Lịch sử
- v1 2026-12-25 16:14: bản đầu. Đoạn làm sạch nay nằm trong `createStateFromText` (tách ra ở #118) nên sửa ở đó; bài hằng ngày, luyện phím yếu và chiến dịch cũng dùng hàm này nhưng chỉ truyền chữ a-z hoặc chuỗi rỗng.
- v2 2026-12-25 16:18: modal vẫn gửi văn bản gốc đã trim qua `onStart`, không gửi `info.text`. Trò nghe chép (`DictationGame.tsx`) dùng chung modal này và cố ý bỏ từ có dấu (DC-01); gửi bản đã làm sạch thì "cá" thành từ "ca". Bài gõ không đổi vì `startCustomGame` làm sạch bằng cùng hàm.
