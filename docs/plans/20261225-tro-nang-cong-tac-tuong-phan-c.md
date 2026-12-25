# Trợ năng: công tắc tương phản cao cho màn gõ và menu, chữ đạt tối thiểu 4,5:1

## File thay đổi

- `docs/plans/20261225-tuong-phan-cao.md`
- `typing-adventure/apps/web/src/styles/high-contrast.css`
- `typing-adventure/apps/web/src/styles/globals.css`
- `typing-adventure/apps/web/src/styles/__tests__/high-contrast.test.ts`
- `typing-adventure/apps/web/src/lib/boot-script.ts`
- `typing-adventure/apps/web/src/lib/__tests__/boot-script.test.ts`
- `typing-adventure/apps/web/src/components/ui/ThemeApplier.tsx`
- `typing-adventure/apps/web/src/components/ui/__tests__/ThemeApplier-high-contrast.test.tsx`
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`
- `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields-high-contrast.test.tsx`
- `typing-adventure/apps/web/src/stores/settings-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-high-contrast.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-high-contrast.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/high-contrast.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Nhóm "Trợ năng" trong Cài đặt có công tắc tương phản cao, mặc định tắt, có nhãn tiếng Việt và tiếng Anh. Bật hoặc tắt nó không làm đổi theme, phông dễ đọc hay cài đặt khác. | AccessibilityFields-high-contrast.test.tsx: render vi và en, tìm checkbox theo tên, kiểm chưa chọn; bấm rồi kiểm store chỉ đổi highContrast, các trường khác giữ nguyên. |
| AC-02 | Khi bật, ở cả 3 theme light, dark, colorful, mọi cặp chữ/nền của chữ chưa gõ, đang gõ, đã gõ, gõ sai, phím ảo (thường, gợi ý, đúng, sai), thanh chỉ số và menu đạt từ 4,5:1; chữ chưa gõ không còn bị giảm opacity. | high-contrast.test.ts phân giải màu từ các file CSS thật và tính tỉ lệ WCAG cho từng cặp × 3 theme. QC đối chiếu bảng cặp với rule trong game.css, ui.css, decor.css và fx.css xem có sót cặp nào không. |
| AC-03 | Khi bật, chữ đang gõ có viền bao quanh; chữ gõ sai có gạch chân lượn sóng và khung, khác với gạch chân thẳng của chữ đã gõ đúng. | high-contrast.test.ts kiểm khai báo outline của .char--active, text-decoration wavy và khung của .char--wrong, gạch chân của .char--correct kể cả khi có data-fx-super. e2e kiểm computed style nếu chạy được. |
| AC-04 | Khi tắt, màu của 3 theme giữ nguyên như hiện tại và <html> không có thuộc tính data-high-contrast. | high-contrast.test.ts kiểm mọi selector trong high-contrast.css đều chứa [data-high-contrast="true"]; diff không đụng tokens.css, game.css, ui.css, fx.css, decor.css; kr-tokens.test.ts vẫn pass. |
| AC-05 | Khách đã bật rồi tải lại trang thì chế độ còn nguyên: script khởi động đặt data-high-contrast trước khi vẽ, và ThemeApplier không gỡ thuộc tính ra ở lượt render đầu. | boot-script.test.ts chạy script với localStorage có highContrast true, false, thiếu và sai kiểu. ThemeApplier-high-contrast.test.tsx kiểm bật, tắt và lúc mount. e2e ghi lại thay đổi thuộc tính bằng MutationObserver khi reload, không lần nào bị gỡ. |
| AC-06 | Khi đã đăng nhập, đổi công tắc sẽ gửi highContrast lên API settings; loadFromServer nạp lại đúng cả true lẫn false và bỏ qua giá trị không phải boolean. Khách chưa đăng nhập không gửi gì. | settings-high-contrast.test.ts (store), mock updateSettings và dùng fake timers, theo mẫu settings-error-mode.test.ts. |
| AC-07 | PUT /api/users/me/settings nhận highContrast true/false và lưu gộp với cài đặt cũ; giá trị không phải boolean ("true", 1, null) bị trả lỗi 400 và không ghi DB. | settings-high-contrast.test.ts (API), mock prisma và session, theo mẫu settings-error-mode.test.ts. |

## Vấn đề

App chỉ có 3 theme light, dark, colorful trong styles/tokens.css, không có chế độ tương phản cao. Chữ mờ, nền màu nhạt và lớp trang trí làm trẻ thị lực kém khó nhìn chữ cần gõ.

## Cách làm

Làm sau phiếu phông dễ đọc (42a7ea6f): phiếu đó tạo nhóm "Trợ năng" (AccessibilityFields.tsx) và lib/boot-script.ts. Đọc lại các file này trước khi sửa, theo đúng mẫu của readableFont, không tạo nhóm hay boot script thứ hai.

0. Viết docs/plans/20261225-tuong-phan-cao.md từ _template.md, để trạng thái approved. Commit `test:` trước, `feat:` sau; commit feat không sửa file test. Không thêm comment trong code.

1. Store (settings-store.ts): thêm `highContrast: boolean`, mặc định false, và `setHighContrast` (set, rồi syncSettingsToDB({ highContrast }) khi đã đăng nhập). loadFromServer chỉ nhận khi `typeof s.highContrast === 'boolean'`. Trong merge: `highContrast: saved.highContrast === true`. Không tăng version persist.

2. API settings/route.ts: thêm `highContrast: z.boolean().optional()`. Không cần đổi schema DB vì settings là JSON.

3. Áp vào trang: dùng thuộc tính `data-high-contrast="true"` trên <html>, khi tắt thì gỡ hẳn. Không đụng data-theme.
- boot-script.ts: đặt thuộc tính khi state.highContrast === true, giữ nguyên logic theme và phông hiện có.
- ThemeApplier: thêm effect phụ thuộc highContrast, nhưng bên trong đọc `useSettingsStore.getState().highContrast`. Lý do: lượt render hydrate đầu có thể trả giá trị mặc định và gỡ mất thuộc tính boot script vừa đặt.

4. CSS: tạo styles/high-contrast.css, import CUỐI danh sách @import trong globals.css (tokens.css vẫn phải đứng đầu, test KR-16 kiểm). Mọi selector trong file phải có `[data-high-contrast='true']`. KHÔNG sửa tokens.css, game.css, ui.css, fx.css, decor.css, nhờ vậy khi tắt màu chắc chắn giữ nguyên và tránh xung đột với các phiếu đang chạy.
a) Bảng màu cho từng theme, selector `[data-theme='X'][data-high-contrast='true']`, giữ tông của theme. Gợi ý, điều chỉnh theo kết quả test:
- light: bg/card/card-soft giữ nguyên; fg #000000; fg-muted #1e293b; primary #1e40af; success #14532d; danger #991b1b; edge #475569; play #fbbf24 với on-play #000000; play-deep #78350f; --ocean #075985.
- colorful: như light nhưng 

## Cách kiểm thử

Từ typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run high-contrast boot-script kr-tokens`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint`. Nếu môi trường có trình duyệt: `pnpm --filter @typing-adventure/web test:e2e high-contrast.spec.ts`.

E2e dùng seedSettings trong e2e/helpers/kr.ts, chạy 3 theme khi bật: gõ vài chữ đúng và một chữ sai (errorMode cho phép đi tiếp), mở menu, đo tỉ lệ chữ/nền từ computed style của phần tử thật, reload và kiểm thuộc tính còn nguyên.

Kiểm tay: Menu → Cài đặt → Trợ năng, bật Tương phản cao, đổi lần lượt 3 theme, gõ đúng và sai, xem phím ảo, thanh chỉ số, menu; tải lại trang; tắt đi và so lại màu cũ.

## Rủi ro

- Phụ thuộc phiếu 42a7ea6f: nếu boot-script.ts hoặc AccessibilityFields.tsx khác dự kiến thì bám theo code đã có.
- settings-store.ts còn bị phiếu 69c9ffb9 sửa phần syncSettingsToDB: chỉ gọi hàm đồng bộ hiện có, không viết lại. vi.ts và en.ts cũng có nhiều phiếu sửa, nên thêm key gọn một chỗ.
- Một số rule gốc dùng !important hoặc có độ ưu tiên cao (.key--correct, .key--wrong, [data-fx-super]); ghi đè thiếu độ ưu tiên thì test token vẫn pass nhưng màn hình sai, cần e2e hoặc kiểm tay.
- Viền thêm cho phím và chữ không được làm lệch layout; dùng outline hoặc box-shadow khi có thể, và giữ được vạch màu ngón tay trên phím.
- Phạm vi là màn gõ và menu. Trang đua, admin, mini game và chế độ bé nhỏ chỉ hưởng token chung, chưa cam kết đạt 4,5:1 ở mọi chỗ.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/e2e/readable-font.spec.ts`, `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields.test.tsx`
