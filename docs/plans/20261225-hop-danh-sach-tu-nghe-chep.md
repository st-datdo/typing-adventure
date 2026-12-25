# Plan: Hộp danh sách từ riêng cho trò Nghe-chép

Trạng thái: approved
Lesson/PR: phiếu "Trò Nghe-chép mượn CustomTextModal" (chi tiết và AC: `docs/plans/20261225-tro-nghe-chep-muon-customtextm.md`)

## Mục tiêu
- Hộp mở từ Nghe-chép nói đúng việc: danh sách từ tiếng Anh, chữ a-z không dấu, tối đa 30 từ, đếm số từ hợp lệ.
- Mở lại hộp thì thấy danh sách đã lưu để sửa tiếp.
- `CustomTextModal` chỉ còn lo đoạn văn của màn gõ chính, chữ lấy từ i18n và hiển thị y như cũ.
- Không làm: đổi luật lọc từ trong engine; thêm nút quay về bộ từ mặc định.

## File thay đổi
- `docs/plans/20261225-tro-nghe-chep-muon-customtextm.md`: plan của PTL
- `docs/plans/20261225-hop-danh-sach-tu-nghe-chep.md`: file này
- `typing-adventure/apps/web/src/components/games/DictationListModal.tsx`: hộp mới
- `typing-adventure/apps/web/src/components/games/DictationGame.tsx`: dùng hộp mới
- `typing-adventure/apps/web/src/components/game/CustomTextModal.tsx`: chữ lấy từ i18n
- `typing-adventure/packages/i18n/src/vi.ts`: khoá mới, sửa giá trị nhóm `custom`
- `typing-adventure/packages/i18n/src/en.ts`: như trên
- `typing-adventure/apps/web/src/components/games/__tests__/DictationListModal.test.tsx`: AC-01 đến AC-04, AC-07
- `typing-adventure/apps/web/src/components/game/__tests__/CustomTextModal.test.tsx`: AC-06
- `typing-adventure/apps/web/e2e/dictation-list.spec.ts`: AC-02, AC-03, AC-05

## Interface chạm tới
- Component mới `DictationListModal` với props `lang`, `initialText?`, `onSave(words)`, `onClose`.
- Khoá i18n mới: `customCount`, `gameDictationListTitle`, `gameDictationListDesc`, `gameDictationListPlaceholder`, `gameDictationListCounter`, `gameDictationListSave`.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không có lỗi.
- `pnpm --filter @typing-adventure/web test:e2e dictation-list custom-text`: đạt hết, cần trình duyệt.

## Lịch sử
- v1 2026-12-25 17:03: bản đầu. Mục "Cách làm" bước 3 trong plan của PTL bị cắt giữa câu; theo AC-06 thì chữ hiển thị phải giữ nguyên, nên sửa giá trị các khoá `customTitle`, `customDesc`, `customPlaceholder`, `customStart` (chưa nơi nào dùng) cho khớp chữ đang hiện và thêm `customCount` cho bộ đếm.
