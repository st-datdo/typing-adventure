# Trò Nghe-chép mượn CustomTextModal nên hộp nhập danh sách từ lại hướng dẫn gõ đoạn văn tiếng Việt

## File thay đổi

- `docs/plans/20261225-hop-danh-sach-tu-nghe-chep.md`
- `typing-adventure/apps/web/src/components/games/DictationListModal.tsx`
- `typing-adventure/apps/web/src/components/games/DictationGame.tsx`
- `typing-adventure/apps/web/src/components/game/CustomTextModal.tsx`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/components/games/__tests__/DictationListModal.test.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/CustomTextModal.test.tsx`
- `typing-adventure/apps/web/e2e/dictation-list.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Hộp mở từ Nghe-chép có tiêu đề, hướng dẫn và ví dụ nói về danh sách từ tiếng Anh, nêu giới hạn 30 từ và chỉ nhận a-z không dấu, ở cả giao diện vi và en. Không còn chữ của hộp nhập đoạn văn. | DictationListModal.test.tsx: renderToStaticMarkup với lang='vi' và lang='en', kiểm tiêu đề, placeholder, số 30 và không chứa t(lang,'customTitle') hay t(lang,'customPlaceholder'). |
| AC-02 | Nút xác nhận ghi 'Lưu danh sách' / 'Save list'. Bấm nút thì đóng hộp, vẫn ở màn giới thiệu Nghe-chép và hiện 'Đang dùng N từ của con' đúng số từ hợp lệ. | Unit test kiểm nhãn nút ở hai ngôn ngữ. e2e/dictation-list.spec.ts: vào /games, mở Nghe-chép, nhập 'cat, dog, school', lưu, kiểm hộp đã đóng, dòng báo 3 từ và nút Bắt đầu vẫn hiện. |
| AC-03 | Bộ đếm hiện số từ hợp lệ theo parseDictationWords: 'Cat, dog CAT cá x2y sun' cho 3/30; nhập 35 từ hợp lệ khác nhau cho 30/30. | DictationListModal.test.tsx truyền initialText với hai trường hợp trên và kiểm chuỗi bộ đếm; e2e kiểm số đổi khi gõ vào ô nhập. |
| AC-04 | Khi có chữ nhưng không từ nào hợp lệ (ví dụ 'mèo chó'), hộp hiện thông báo gameDictationListEmpty và nút lưu bị khoá. Ô trống thì nút lưu cũng khoá nhưng không hiện thông báo. | DictationListModal.test.tsx với initialText='mèo chó' và không truyền initialText: kiểm thông báo và thuộc tính disabled của nút lưu. |
| AC-05 | Mở lại hộp sau khi đã lưu thì thấy danh sách đã lưu để sửa tiếp. Bấm Hủy, ✕ hoặc nền thì danh sách đang dùng không đổi. | e2e/dictation-list.spec.ts: lưu 3 từ, mở lại, kiểm ô nhập có 'cat, dog, school', sửa rồi bấm Hủy, kiểm dòng báo vẫn là 3 từ. |
| AC-06 | Từ màn gõ chính, hộp nhập đoạn văn giữ nguyên hành vi có sau phiếu f26888fa: chữ hiển thị, bộ đếm từ và ký tự, điều kiện khoá nút, và bấm bắt đầu thì mở ván với đoạn văn đã nhập. | CustomTextModal.test.tsx kiểm tiêu đề, nhãn, ví dụ, bộ đếm 0 và nút bắt đầu bị khoá khi trống; chạy lại e2e/custom-text.spec.ts của phiếu f26888fa, không sửa file đó và phải xanh. |
| AC-07 | CustomTextModal và DictationListModal không còn chuỗi hiển thị chọn bằng lang === 'vi'; mọi khoá mới có ở cả vi.ts và en.ts. | Tìm lang === trong hai file, không có kết quả; pnpm typecheck xanh; unit test kiểm các khoá mới tồn tại và khác rỗng trong cả vi và en. |

## Vấn đề

CustomTextModal đang làm hai việc: nhập đoạn văn để luyện gõ ở màn chính và nhập danh sách từ cho trò Nghe-chép. Ở Nghe-chép, bé vẫn thấy tiêu đề "Nhập văn bản tùy chỉnh", ví dụ "Con mèo ngồi trên mái nhà..." và nút "Bắt đầu luyện". Thực tế parseDictationWords chỉ nhận từ a-z không dấu, tối đa 30 từ, và nút đó chỉ lưu danh sách chứ không bắt đầu chơi. Làm theo ví dụ thì phần lớn từ bị loại mà không báo từ nào. Modal cũng ghi cứng chữ vi/en trong component, trái quy ước i18n, dù vi.ts đã có sẵn customTitle, customDesc, customPlaceholder, customStart, customCancel.

## Cách làm

Tách hộp nhập danh sách từ của Nghe-chép thành component riêng, còn CustomTextModal chỉ lo đoạn văn cho màn gõ chính. Không đổi engine: parseDictationWords và DICTATION_MAX_WORDS đã export sẵn.

0. Làm SAU phiếu f26888fa (phiếu đó cũng sửa CustomTextModal.tsx). Đọc lại bản mới nhất của file, giữ nguyên mọi hành vi, bộ đếm và thông báo mà phiếu đó thêm. Viết docs/plans/20261225-hop-danh-sach-tu-nghe-chep.md theo _template.md, đánh dấu approved trước khi sửa code. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment vào code.

1. Tạo components/games/DictationListModal.tsx ('use client'), props: { lang: Lang; initialText?: string; onSave: (words: string[]) => void; onClose: () => void }. Nhận lang qua prop để test render tĩnh được cả vi và en (Vitest chạy môi trường node, dùng renderToStaticMarkup).
 - Dùng lại các class ui-overlay, ui-modal ta-modal ta-modal--sm, ta-modal-head, ta-modal-title, ta-modal-body, ui-label, ui-input ta-textarea, ta-hint, ta-modal-actions, ui-btn, ui-btn--go. Giữ role="dialog", aria-modal, aria-labelledby, label htmlFor, nút ✕ với navClose, bấm nền thì đóng. Đặt id riêng: dictation-list-title, dictation-list-text.
 - const words = parseDictationWords(text). Bộ đếm hiện words.length / DICTATION_MAX_WORDS, có role="status". Không tự viết lại luật lọc từ.
 - Có chữ nhưng words rỗng: hiện khoá có sẵn gameDictationListEmpty ngay trong hộp. Nút lưu disabled khi words rỗng; bấm lưu gọi onSave(words).

2. DictationGame.tsx: thay CustomTextModal bằng DictationListModal, truyền lang và initialText={customWords?.join(', ')} để mở lại thấy danh sách đã lưu và sửa tiếp. onSave thì setCustomWords(words) và đóng hộp, vẫn ở màn intro. Vì không còn lưu được danh sách rỗng, bỏ nhánh cảnh báo gameDictationListEmpty ở intro; giữ dòng gameDictationListCount. Bỏ import parseDictationWords và CustomTextModal ở file này.

3. CustomTextModal.tsx: thay mọi biểu thức lang === 'vi' bằng t()/tReplace(). Dùng customTitle, customDesc,

## Cách kiểm thử

Trong typing-adventure/:
1. pnpm --filter @typing-adventure/web exec vitest run DictationListModal CustomTextModal dictation-ui
2. pnpm test, pnpm typecheck, pnpm lint (0 lỗi)
3. pnpm --filter @typing-adventure/web test:e2e dictation-list custom-text
Thử tay với pnpm dev: vào /games, mở Nghe-chép, bấm 'Danh sách từ của con', nhập 'cat, dog, mèo, school', thấy 3/30, lưu, bắt đầu chơi và ván có 3 từ. Đổi sang tiếng Anh và kiểm lại. Sau đó về màn gõ chính, mở hộp nhập văn bản và kiểm vẫn nhập đoạn văn như trước.

## Rủi ro

- Trùng file CustomTextModal.tsx với phiếu f26888fa: phải làm trên bản đã merge, không đưa lại chữ hoặc bộ đếm cũ.
- vi.ts và en.ts đang được nhiều phiếu khác sửa, dễ xung đột khi merge: chỉ thêm khoá cạnh nhóm gameDictation và custom, không sắp xếp lại file.
- Trước đây lưu chữ không hợp lệ làm danh sách rỗng và trò quay về bộ từ mặc định. Nay nút lưu bị khoá nên muốn về bộ mặc định phải thoát trò rồi vào lại.
- Vitest chạy môi trường node, không có DOM: thao tác gõ, bấm và đóng hộp phải kiểm bằng Playwright.
