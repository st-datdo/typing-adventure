# Màn gõ chính: mỗi phím không render lại menu đang đóng và toàn bộ phím ảo

## File thay đổi

- `docs/plans/20261224-go-phim-khong-render-lai-menu.md`
- `typing-adventure/apps/web/src/lib/keyboard-visual.ts`
- `typing-adventure/apps/web/src/lib/__tests__/keyboard-visual.test.ts`
- `typing-adventure/apps/web/src/components/game/Keyboard.tsx`
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/e2e/typing-render.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi menu đóng, gõ đúng 20 ký tự (ván chưa kết thúc) không làm SideNav render lại lần nào. | e2e typing-render.spec.ts: gắn bộ đếm ghi __reactProps$ lên #side-nav, gõ 20 ký tự, số đếm bằng 0 và có 20 .char--correct; sau đó mở menu thì số đếm phải lớn hơn 0 (chứng minh bộ đếm hoạt động). |
| AC-02 | Khi gõ, chỉ những phím ảo có class thay đổi mới render lại, kể cả ở phím đầu tiên của ván. | e2e: gắn bộ đếm lên mọi .key và MutationObserver theo dõi thuộc tính class; gõ ký tự đầu rồi vài ký tự tiếp, đợi hơn 200ms cho nháy tắt. Mọi phím có số đếm lớn hơn 0 đều có thay đổi class được ghi nhận; các phím còn lại có số đếm 0. |
| AC-03 | Các keydown lặp của một phím đang giữ không làm Keyboard render lại. | e2e: dispatch keydown key 'a' lên window một lần, đợi ổn định, đặt lại bộ đếm, dispatch thêm 10 keydown repeat: true; số đếm trên .keyboard và mọi .key bằng 0, phím a vẫn có key--pressed; dispatch keyup thì mất key--pressed. Unit: addKey với key đã có trả cùng tham chiếu Set. |
| AC-04 | Các hàm trạng thái phím trả lại cùng tham chiếu khi không có gì đổi, trả bản mới khi có đổi, và chuỗi class giữ nguyên như trước. | keyboard-visual.test.ts: kiểm addKey, removeKey, setFlash, clearFlash ở cả hai trường hợp và không sửa đối tượng đầu vào; keyClassName cho phím thường, highlight, pressed, correct, wrong và numpad. |
| AC-05 | Mở menu, đổi chế độ, đổi cấp độ, chọn gói từ, mở cài đặt và mở lịch sử từ menu vẫn hoạt động như cũ. | Chạy e2e kr-sidenav.spec.ts. Trong typing-render.spec.ts, dùng page.route giả API gói từ trả một gói: sau khi gõ vài ký tự, mở menu, chọn gói đó, văn bản đổi sang từ của gói; nút Cài đặt và Lịch sử mở đúng bảng và đóng menu. |
| AC-06 | Bấm phím ảo vẫn nhập đúng ký tự ở đầu ván và giữa ván, và phím Backspace ảo vẫn hoạt động. | e2e: bấm phím ảo ứng với hai ký tự đầu, có 2 .char--correct; với errorMode cần xoá lỗi, gõ sai rồi bấm Backspace ảo thì lỗi được xoá. Đọc Keyboard.tsx xác nhận onPress gọi onKeyClick mới nhất qua ref. |
| AC-07 | Test Keyboard hiện có và toàn bộ kiểm tra tự động vẫn đạt. | Không sửa Keyboard.test.tsx; pnpm typecheck, pnpm lint (0 error) và pnpm test đều đạt. |

## Vấn đề

GameEngine đăng ký cả game store nên render lại ở mỗi phím gõ, kéo theo SideNav dù menu đang đóng (SideNav luôn được mount, dựng lại các thẻ chọn, danh sách gói từ và liên kết). Keyboard còn tự đổi state khi nhấn, khi nhả, khi bật nháy và khi tắt nháy sau 200ms; mỗi lần đều dựng lại mọi phím. Khi giữ phím, handleDown tạo Set mới ở từng keydown lặp dù phím đã có trong Set.

## Cách làm

Nguyên nhân: SideNav không memo và nhận 2 callback inline; các phím ảo là div dựng thẳng trong Keyboard nên mọi state đổi đều dựng lại tất cả. GameEngine cần gameState ở mỗi phím nên vẫn render theo phím; phiếu này chỉ chặn lan xuống SideNav và từng phím. KHÔNG tách lại GameEngine, KHÔNG sửa useGameEngine.ts, game-store.ts hay game-engine. Không thêm dependency, không thêm comment.

0. Viết docs/plans/20261224-go-phim-khong-render-lai-menu.md theo _template.md, đánh dấu approved. Commit `test:` (unit + e2e) trước, rồi commit code không sửa file test.

1. Tạo apps/web/src/lib/keyboard-visual.ts gồm hàm thuần:
- `addKey(set, key)`: đã có key thì trả CHÍNH set cũ, chưa có thì trả Set mới.
- `removeKey(set, key)`: không có key thì trả set cũ, có thì trả Set mới.
- `setFlash(map, key, type)`: cùng type thì trả map cũ; `clearFlash(map, key)`: không có key thì trả map cũ.
- `keyClassName({ cls, finger, highlighted, pressed, flash, numpad })`: trả đúng chuỗi class như hiện nay, cùng thứ tự (key, [numpad-key], key--<cls>, key--finger-<finger>, key--highlight, key--pressed, key--correct/key--wrong).

2. Keyboard.tsx:
- Thêm component `KeyCap` bọc `memo`, props chỉ gồm giá trị nguyên thủy và một callback ổn định: `className`, `dataKey`, `display`, `keyValue`, `onPress`. Nó render đúng div cũ (class, data-key, onPointerDown). Dùng cho cả phím chính và numpad.
- `onPress` phải ổn định dù `onKeyClick` đổi (handleKeypress đổi ở phím đầu tiên khi startTime được đặt): giữ `onKeyClick` mới nhất trong ref, cập nhật ref trong effect, và dùng useCallback deps rỗng. Không ghi ref trong lúc render.
- Giữ điều kiện bấm: phím chính chỉ gọi khi key dài 1 ký tự hoặc là Backspace; numpad chỉ khi key dài 1 ký tự.
- handleDown/handleUp và hai lần set flash dùng các hàm ở bước 1. Không bỏ qua sự kiện chỉ vì `e.repeat`: phím giữ sẵn trước khi trang có focus vẫn phải hiện nhấn. Giữ logic id nháy và 200ms.

3. SideNav.tsx: export bản bọc memo, `export const SideNav = memo(function SideNav(...) {...}

## Cách kiểm thử

Trong typing-adventure/:
1. Nếu chưa cài: pnpm install, rồi pnpm --filter @typing-adventure/db db:generate.
2. pnpm --filter @typing-adventure/web exec vitest run keyboard-visual Keyboard
3. pnpm typecheck && pnpm lint && pnpm test
4. E2E cần biến PORT và trình duyệt Chromium của Playwright: PORT=3100 pnpm --filter @typing-adventure/web exec playwright test typing-render kr-sidenav kr-perf (chọn cổng trống; nạp ../.wt-env nếu có).
5. Kiểm tay nếu cần: pnpm dev, bật React DevTools Profiler, gõ khi menu đóng; SideNav không xuất hiện trong danh sách render, chỉ vài KeyCap render.

## Rủi ro

- GameEngine.tsx cũng nằm trong phiếu 5f96e98d và 2712f854, SideNav.tsx trong phiếu 7a74aec6. Phiếu này xếp sau 2712f854; thay đổi ở hai file rất nhỏ, nhưng vẫn có thể phải rebase với hai phiếu kia.
- Nếu callback của KeyCap giữ bản onKeyClick cũ, bấm phím ảo sẽ sai sau khi ván bắt đầu hoặc kết thúc; vì vậy phải dùng ref cập nhật.
- Bộ đếm e2e dựa vào thuộc tính nội bộ __reactProps$ của React, có thể đổi khi nâng React; kiểm chứng dương sẽ báo hỏng thay vì đạt giả.
- SideNav vẫn render lại khi cài đặt đổi, khi đạt mục tiêu ngày hoặc khi tải xong gói từ; đây là đúng chủ ý.
- GameEngine, WordDisplay, StatsBar và HandGuide vẫn render theo mỗi phím; ngoài phạm vi phiếu.
- E2E cần chạy được dev server; nếu môi trường thiếu DB hoặc trình duyệt, QC phải ghi rõ phần chưa chạy, không coi là đạt.
