# Trợ năng: thêm nhóm cài đặt "Trợ năng" và công tắc phông dễ đọc, đủ dấu tiếng Việt

## File thay đổi

- `docs/plans/20261225-phong-de-doc.md`
- `typing-adventure/apps/web/src/app/layout.tsx`
- `typing-adventure/apps/web/src/lib/boot-script.ts`
- `typing-adventure/apps/web/src/lib/__tests__/boot-script.test.ts`
- `typing-adventure/apps/web/src/styles/tokens.css`
- `typing-adventure/apps/web/src/styles/__tests__/readable-font.test.ts`
- `typing-adventure/apps/web/src/components/ui/ThemeApplier.tsx`
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`
- `typing-adventure/apps/web/src/components/settings/__tests__/AccessibilityFields.test.tsx`
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`
- `typing-adventure/apps/web/src/stores/settings-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-readable-font.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-readable-font.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/readable-font.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | RF-01: Cài đặt có nhóm "Trợ năng" (en: "Accessibility") nằm ở component riêng AccessibilityFields, chứa công tắc phông dễ đọc có tên trợ năng; người dùng mới thấy công tắc tắt. | Vitest `AccessibilityFields.test.tsx` render View bằng renderToStaticMarkup với vi và en: có role=group gắn với tiêu đề, checkbox có nhãn, checked đúng theo prop. Đọc SettingsPanel.tsx thấy dùng <AccessibilityFields />. E2E mở Cài đặt thấy nhóm và công tắc chưa bật. |
| AC-02 | RF-02: Bật công tắc thì menu, chữ trong màn gõ và phím ảo đổi sang Lexend ngay, không cần tải lại; tắt thì cả ba trở lại Baloo 2 và <html> không còn data-font. | E2E `readable-font.spec.ts`: bật rồi tắt công tắc, mỗi lần đọc font-family tính được của `.side-nav`, `.word-display .char`, `.keyboard .key`. Vitest `styles/__tests__/readable-font.test.ts` kiểm khối `:root[data-font='readable']` gán --font-kid bằng var(--font-readable); test KR-03 cũ vẫn xanh. |
| AC-03 | RF-03: Khi bật, chuỗi gồm đủ nguyên âm tiếng Việt a ă â e ê i o ô ơ u ư y ở dạng không dấu và với 5 dấu thanh, cả chữ thường và chữ hoa, cùng đ/Đ, được vẽ hoàn toàn bằng Lexend. | E2E chèn một phần tử chứa chuỗi đó (dạng NFC) vào body, chờ phông tải xong, gọi CDP CSS.getPlatformFontsForNode: mọi phông trả về đều là Lexend và isCustomFont = true, tổng glyphCount lớn hơn 0. |
| AC-04 | RF-04: Khách bật công tắc rồi tải lại trang thì lựa chọn còn nguyên và được script khởi động áp ngay cả khi React không chạy; dữ liệu localStorage hỏng hoặc readableFont khác true thì không đặt data-font, và cách chọn theme cũ không đổi. | Vitest `boot-script.test.ts` chạy BOOT_SCRIPT với localStorage/document giả: true, false, 'true', 1, thiếu, JSON hỏng, theme dark/colorful/lạ, version 0. E2E: seed readableFont true, chặn `**/_next/static/chunks/**/*.js`, mở trang, thấy html có data-font=readable; ca khác bật bằng công tắc, reload không chặn, vẫn còn bật. |
| AC-05 | RF-05: Đã đăng nhập thì đổi công tắc gửi readableFont lên API settings sau debounce, khách thì không gọi API; loadFromServer nhận true và false, bỏ qua 'true', 1, null và khi thiếu; clearAll đưa về false. | Vitest `settings-readable-font.test.ts` ở stores, theo mẫu settings-error-mode.test.ts: mock updateSettings, dùng fake timers 300 ms. |
| AC-06 | RF-06: PUT /api/users/me/settings nhận readableFont true/false và gộp vào settings đang có; giá trị không phải boolean ('true', 1, null, object) trả 400 và không ghi DB. | Vitest `settings-readable-font.test.ts` trong api/users/me/settings/__tests__, theo mẫu settings-error-mode.test.ts. |

## Vấn đề

Toàn app chỉ dùng phông Baloo 2 (biến --font-kid trong app/layout.tsx và styles/tokens.css). Trẻ khó đọc không có cách đổi sang phông thoáng, dễ phân biệt chữ hơn, và Cài đặt chưa có nhóm Trợ năng.

## Cách làm

Tạo plan `docs/plans/20261225-phong-de-doc.md` từ `_template.md` với ID RF-01..RF-06, đánh dấu approved rồi mới sửa code. Commit `test:` trước, `feat:` sau; commit `feat:` không sửa file test. Không thêm comment, không thêm dependency, không sửa schema Prisma (`settings` là cột JSON).

1. `app/layout.tsx`: thêm `Lexend` từ `next/font/google` ở cấp module: `subsets: ['latin', 'vietnamese']`, `variable: '--font-readable'`, `display: 'swap'`, `preload: false` (để bé không bật công tắc không phải tải trước phông). Gắn cả hai class variable vào `<html>`. Giữ nguyên Baloo 2.

2. `styles/tokens.css`: thêm một khối `:root[data-font='readable'] { --font-kid: var(--font-readable); }`. Độ ưu tiên của selector này cao hơn class do next/font sinh ra, nên `--font-ui`, `--font-body`, `--font-heading` và mọi chỗ dùng `--font-kid` đều đổi theo. Không đổi ba dòng `--font-*` hiện có (test KR-03 đang kiểm). Không sửa `game.css` vì phiếu khác đang sửa.

3. `lib/boot-script.ts` (mới): chuyển chuỗi `THEME_BOOT` ra đây, export `BOOT_SCRIPT` (không export thêm từ `layout.tsx`, Next không cho). Giữ nguyên logic theme; thêm: nếu `(j.state||{}).readableFont===true` thì đặt `data-font="readable"` lên `documentElement`. Giá trị khác `true` thì không đặt. Vẫn bọc try/catch. `layout.tsx` dùng `BOOT_SCRIPT`.

4. `ThemeApplier.tsx`: thêm effect theo `readableFont`: `=== true` thì đặt `data-font="readable"`, ngược lại `removeAttribute('data-font')`.

5. `settings-store.ts`: `readableFont: boolean`, mặc định `false`, `setReadableFont`. Khi `_isLoggedIn` thì đồng bộ `{ readableFont: value }` qua đúng cơ chế debounce có trong file lúc làm (phiếu 69c9ffb9 đổi `syncSettingsToDB` sang gộp patch; làm trên bản đó). `loadFromServer` chỉ nhận khi `typeof s.readableFont === 'boolean'`, theo mẫu `lockGamesUntilGoal`. Không tăng `version` của persist.

6. `api/users/me/settings/route.ts`: thêm `readableFont: z.boolean().optional()`.

7. `components/settings/AccessibilityFields.tsx` (mới), theo mẫu `ErrorModeField

## Cách kiểm thử

Chạy từ `typing-adventure/`:
1. `pnpm --filter @typing-adventure/web exec vitest run readable-font boot-script AccessibilityFields kr-tokens settings`
2. `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 error), `pnpm build` (kiểm next/font tải được Lexend và layout hợp lệ).
3. E2E, cần nạp PORT: `set -a && . ../.wt-env && set +a`, rồi `pnpm --filter @typing-adventure/web test:e2e readable-font.spec.ts`; chạy thêm `kr-layout.spec.ts`, `hf-layout.spec.ts`, `fx-settings.spec.ts` để bắt hồi quy bố cục.
4. Xem bằng mắt: Menu → Cài đặt → Trợ năng, bật phông dễ đọc ở vi và en, theme sáng và tối, bề ngang 1280px và 375px: chữ trên phím ảo và nút menu không tràn, không bị cắt.

## Rủi ro

- Lexend rộng hơn Baloo 2: nhãn dài có thể tràn ở phím Shift/Caps/Enter, nút menu hoặc màn 375px. Nếu tràn, chỉnh trong phạm vi `[data-font='readable']` ở tokens.css, không sửa game.css.
- `next/font/google` tải phông lúc build/dev: máy không có mạng sẽ lỗi hoặc dùng phông dự phòng, làm RF-03 đỏ. Baloo 2 hiện cũng phụ thuộc mạng như vậy.
- `preload: false` và `display: swap`: lần đầu bật có thể thấy phông dự phòng chớp nhanh trước khi Lexend tải xong; chấp nhận được.
- `layout.tsx` và script khởi động chạy trên mọi trang: sai cú pháp là mất theme lúc tải, nên boot-script.test.ts phải giữ đủ ca theme cũ.
- Phiếu 69c9ffb9 sửa cách đồng bộ trong settings-store.ts, nên làm sau phiếu đó. vi.ts và en.ts cũng đang được phiếu 106b5d55, 2712f854, 7a74aec6 sửa: chỉ thêm key để dễ gộp.
- API dùng `.passthrough()`: quên khai báo readableFont trong schema thì giá trị sai kiểu vẫn lọt vào DB; RF-06 bắt lỗi này.
