# E2E fx-combo: bỏ lệnh chờ cứng 900ms trong setup, riêng file này tốn khoảng 24 giây mỗi lần chạy

Trạng thái: approved (chỉ duyệt hướng làm; AC-03 và AC-04 chưa đạt, chờ đo bằng config gốc, chưa merge)

## File thay đổi

- `docs/plans/20261225-e2e-fx-combo-bo-lenh-cho-cung.md`
- `typing-adventure/apps/web/e2e/helpers/fx.ts`
- `typing-adventure/apps/web/e2e/fx-combo.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Hàm setup của fx-combo.spec.ts không còn waitForTimeout; nó gọi waitForGameReady, và hàm này chỉ chờ điều kiện quan sát được (chữ hiện, đủ 2 canvas.fx-canvas, font sẵn sàng, animation .kr-enter đã xong), không có lệnh chờ số cố định. | Đọc setup trong fx-combo.spec.ts và waitForGameReady trong helpers/fx.ts; tìm waitForTimeout và setTimeout trong hai hàm này, phải không có. |
| AC-02 | waitForGameReady chỉ kết thúc sớm animation của phần tử có class kr-enter, không đụng animation hiệu ứng combo và không bật reduced motion. | Đọc điều kiện lọc trước lời gọi finish(); kiểm không có emulateMedia hay reducedMotion trong diff. |
| AC-03 | Toàn bộ ca trong fx-combo.spec.ts đạt ở 3 lần chạy liên tiếp với retries bằng 0. | Từ typing-adventure, nạp ../.wt-env rồi chạy 3 lần: pnpm --filter @typing-adventure/web exec playwright test e2e/fx-combo.spec.ts --retries=0. Cả 3 lần không có ca failed, flaky hay skipped. |
| AC-04 | Tổng thời gian chạy fx-combo.spec.ts giảm ít nhất 15 giây so với trước khi sửa, đo trên cùng máy và cùng lệnh server; số trước và sau được ghi trong file plan để đưa vào PR. | So dòng tổng 'passed (…)' của reporter list giữa bản gốc và bản đã sửa, sau một lượt làm nóng cho mỗi bản; đối chiếu với số ghi trong file plan. |
| AC-05 | Không bớt ca test, không nới ngưỡng hay timeout nào, và mọi waitForTimeout khác trong fx-combo.spec.ts giữ nguyên. | Xem git diff của fx-combo.spec.ts: chỉ đổi phần import và thân hàm setup. Chạy playwright test e2e/fx-combo.spec.ts --list trên bản gốc và bản sửa, số ca và tên ca phải bằng nhau. |
| AC-06 | Typecheck đạt và không file nào ngoài ba file trong plan bị sửa. | Chạy pnpm typecheck trong typing-adventure, phải không lỗi; xem git diff --name-only so với nhánh gốc. |

## Vấn đề

Hàm setup của fx-combo.spec.ts gọi waitForTimeout(900) sau khi chữ đã hiện, rồi mới mở hộp văn bản tự nhập. Hàm này được gọi khoảng 27 lần trong file, tức khoảng 24 giây chỉ để ngồi chờ. Playwright đang chạy 1 worker, không song song, nên thời gian này cộng thẳng vào tổng. Các bước ngay sau trong startCustomText đã tự chờ phần tử. Chờ cứng cũng dễ gây lỗi chập chờn khi máy chậm hơn 900ms. kr-perf.spec.ts có kiểu chờ tương tự (800ms).

## Cách làm

Mục tiêu: chỉ sửa code e2e, không đụng code ứng dụng.

Đã đọc code, 900ms đang che ba việc:
- Animation vào màn `.kr-enter` (`kr-pop-in` 400ms, trễ 80ms mỗi khối, khối cuối xong ở khoảng 640ms). Nó dịch và co `.word-stage`, nên ảnh hưởng các ca đo toạ độ (FX-03, FX-07, FX-08).
- `FxBackdrop` và `TierConfetti` nạp bằng `next/dynamic`; mỗi cái gắn một `canvas.fx-canvas` khi sẵn sàng.
- Font `display: swap` có thể làm chữ xê dịch.
Nếu chỉ xoá lệnh chờ thì dễ chập chờn. Nếu ngồi chờ animation tự hết thì chỉ bớt được khoảng 0,26 giây mỗi lần, không đạt 15 giây. Vì vậy cho animation vào màn kết thúc ngay.

Các bước:
1. Tạo `docs/plans/20261225-e2e-fx-combo-bo-lenh-cho-cung.md` theo `_template.md`, trạng thái `approved`.
2. TRƯỚC khi sửa, chạy file `fx-combo.spec.ts` và ghi tổng thời gian. Chạy một lượt làm nóng trước, không lấy số của lượt đó.
3. Trong `e2e/helpers/fx.ts` thêm hàm export `waitForGameReady(page: Page)`, làm lần lượt:
   - chờ `.word-display .char` đầu tiên hiện;
   - `await expect(page.locator('canvas.fx-canvas')).toHaveCount(2)` (import `expect` từ `@playwright/test`);
   - `page.evaluate` chờ `document.fonts.ready`, rồi duyệt `document.getAnimations()`, chỉ lấy animation có `effect` là `KeyframeEffect` và `target` có class `kr-enter`, gọi `finish()`;
   - `page.waitForFunction` xác nhận không còn animation nào của phần tử `.kr-enter` có `playState` khác `finished`.
   Không gọi `finish()` cho animation khác, không bật reduced motion (sẽ đổi mức hiệu ứng), không dùng `networkidle`.
4. Trong `setup` của `fx-combo.spec.ts`, thay dòng chờ `.char` và `waitForTimeout(900)` bằng `await waitForGameReady(page)`, giữ `startCustomText` ngay sau. Không sửa gì khác trong file.
5. Chạy lại 3 lần liên tiếp, ghi số trước và sau vào mục Cách kiểm của file plan và mô tả PR.

Ngoài phạm vi: `kr-perf.spec.ts` giữ nguyên, vì 800ms ở đó chỉ chạy một lần và là khoảng lắng trước khi đo long task dưới CPU throttle. Không sửa `startCustomText` trong `hf.ts` (nhiều spec dùng chung).

## Cách kiểm thử

Từ typing-adventure:
1. Chuẩn bị môi trường: pnpm install, db:generate, rồi `set -a && . ../.wt-env && set +a` để có PORT.
2. Ở bản gốc, chạy `pnpm --filter @typing-adventure/web exec playwright test e2e/fx-combo.spec.ts --retries=0` hai lần, lấy tổng thời gian của lần hai.
3. Ở bản đã sửa, chạy một lượt làm nóng, rồi chạy cùng lệnh 3 lần liên tiếp. Cả 3 lần phải đạt hết, và tổng thời gian giảm ít nhất 15 giây.
4. Chạy `pnpm typecheck` và xem git diff để chắc chỉ phần import và hàm setup của spec thay đổi.

### Kết quả đo (2026-12-25)

Cùng máy, cùng lệnh server, `--retries=0`, 26 ca, mỗi bản có một lượt làm nóng trước:

| Bản | Reporter | Cả lệnh (`time`) | Tổng thời gian các ca |
|---|---|---|---|
| Trước khi sửa | 26 passed (1.7m) | 102,4 giây | 88,4 giây |
| Sau, lần 1 | 26 passed (1.4m) | 85,7 giây | 71,5 giây |
| Sau, lần 2 | 26 passed (1.4m) | 85,4 giây | 71,1 giây |
| Sau, lần 3 | 26 passed (1.4m) | 86,0 giây | 71,9 giây |

Cả lệnh giảm khoảng 16,4 đến 17,0 giây. Không có ca failed, flaky hay skipped.

Điều kiện đo khác lệnh ở trên, vì sandbox chặn Mach port của Chromium, pipe của `tsx` CLI, file watcher và việc tải browser:
- Dùng Chromium headless shell bản 1255 có sẵn trên máy (Playwright trong repo cần bản 1248), với `--single-process --no-zygote`.
- Mỗi ca chạy trong một browser mới, qua một config tạm không commit, nên số tuyệt đối gồm cả thời gian mở browser.
- `E2E_SERVER_CMD='node --import tsx server.ts'` và `WATCHPACK_POLLING=true`.

AC-03 và AC-04 CHƯA được xác nhận: chưa có lần chạy đạt nào bằng `playwright.config.ts` gốc, và mức giảm đo được chỉ hơn ngưỡng 15 giây khoảng 1,4 giây. Workflow CI không chạy e2e, nên cần người chạy ở máy không có sandbox, theo bước 2 và 3 ở trên (bản gốc là commit `49a1054`), rồi ghi số vào đây trước khi merge.

## Rủi ro

- Ở chế độ dev, lần đầu biên dịch chunk động có thể chậm hơn 5 giây mặc định của expect. Nếu gặp, chỉ đặt timeout dài hơn cho bước chờ canvas trong helper mới, không sửa ngưỡng trong các ca test.
- Hai canvas có mặt chưa chứng minh thư viện canvas-confetti hay chunk TierRunner đã nạp xong. Các ca confetti vẫn còn lệnh chờ 1000ms trước mốc combo nên có thời gian nạp; ca runner cần được theo dõi qua 3 lần chạy.
- FX-20 bắt đầu nghe request /api/ ngay sau setup. Request /api/wordpacks phát đi lúc màn chơi mount, trước khi setup xong, nên không bị tính; nếu ca này đỏ thì chờ request đó trong setup, không nới kiểm tra.
- Mức giảm phụ thuộc tốc độ máy và thời gian nạp chunk. Phải đo trước và sau trên cùng máy, cùng kiểu server.

## Lịch sử

- 2026-12-25 05:21: sửa tên file plan trong mục File thay đổi cho khớp file Hub tạo; thêm trạng thái và kết quả đo. Hướng làm không đổi.
- 2026-12-25 11:05: theo nhận xét PR, sửa tên file plan ở bước 1, bỏ chữ thừa ở câu cụt trong mục Ngoài phạm vi, ghi rõ AC-03 và AC-04 còn chờ đo bằng config gốc. Hướng làm không đổi.
- 2026-12-25 11:12: theo nhận xét PR, ghi rõ ở dòng Trạng thái rằng AC-03 và AC-04 chưa đạt. Chưa có số đo mới. Hướng làm không đổi.
