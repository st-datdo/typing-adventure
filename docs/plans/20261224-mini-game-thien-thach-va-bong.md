# Mini game Thiên thạch và Bóng bay: không render lại bàn phím ở mỗi khung hình

## File thay đổi

- `docs/plans/20261224-ban-phim-lon-khong-render-lai.md`
- `typing-adventure/apps/web/src/components/little/BigKeyboard.tsx`
- `typing-adventure/apps/web/src/components/little/__tests__/BigKeyboard.test.tsx`
- `typing-adventure/apps/web/e2e/big-keyboard-render.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Ở cả Bóng bay và Thiên thạch, khi đang chơi mà không gõ phím, BigKeyboard render lại 0 lần qua 60 khung hình liên tiếp trong khi bóng hoặc thiên thạch vẫn di chuyển. | e2e/big-keyboard-render.spec.ts: qua 60 requestAnimationFrame, tham chiếu __reactProps$ của nút .little-key đổi 0 lần, còn style top/bottom của vật thể có đổi. Đối chứng: gõ một phím thì bộ đếm tăng. Test này phải đỏ trên code trước khi thêm memo. |
| AC-02 | Gõ phím đúng thì phím đó có class little-key--pressed, gõ phím sai thì có little-key--wrong, ở cả hai game, và class mất sau khoảng 400 ms. | e2e/big-keyboard-render.spec.ts: phát keydown với chữ đầu của một vật thể đang hiện và với một chữ không khớp, đọc class của nút trong 1–2 khung hình; sau đó chờ class biến mất. |
| AC-03 | Nhấn cùng một phím sai hai lần liên tiếp trong lúc còn nháy vẫn chạy lại hiệu ứng ở cả hai game. | e2e/big-keyboard-render.spec.ts: gõ cùng một phím sai hai lần cách nhau dưới 400 ms; phần tử nút sau lần hai là phần tử DOM khác lần một và vẫn có class little-key--wrong. |
| AC-04 | Chạm vào phím trên màn hình vẫn được tính như gõ bàn phím. | e2e/big-keyboard-render.spec.ts: phát pointerdown trên nút của một chữ không khớp vật thể nào, nút đó có class little-key--wrong. |
| AC-05 | BigKeyboard là component memo dùng so sánh mặc định, và markup giữ như cũ: 26 nút, đúng class target/wrong/pressed, có 👇 khi hintLevel bằng 2. | pnpm --filter @typing-adventure/web exec vitest run BigKeyboard |
| AC-06 | Các test trong games-ui.test.tsx cùng toàn bộ typecheck, lint và unit test vẫn đạt, không sửa test cũ. | pnpm typecheck && pnpm lint && pnpm test; xem diff xác nhận games-ui.test.tsx không đổi. |

## Vấn đề

MeteorGame và BalloonGame gọi setGame trong requestAnimationFrame, nên cả component render lại ở mỗi khung hình. BigKeyboard nằm trong cây này, không dùng memo, nên 26 nút phím được dựng và so sánh lại liên tục dù props chỉ đổi khi bé gõ phím. onPress đã là useCallback, còn wrongKey và pressedKey là state ổn định, nên React.memo có tác dụng ngay.

## Cách làm

Nguyên nhân: MeteorGame và BalloonGame gọi setGame mỗi khung hình, BigKeyboard không memo nên render theo. Props truyền vào đã ổn định: target=null, hintLevel=0, missed/pressed là state, handleKey là useCallback, voice từ useLittleVoice là useMemo. Vì vậy chỉ cần sửa BigKeyboard; KHÔNG sửa MeteorGame, BalloonGame, useLittleVoice hay game-engine.

0. Tạo docs/plans/20261224-ban-phim-lon-khong-render-lai.md theo docs/plans/_template.md, trạng thái approved, liệt kê đủ các file của phiếu. Commit `test:` trước, commit code sau; commit code không sửa file test. Không thêm comment, không thêm dependency (không thêm jsdom, không sửa package.json).

1. BigKeyboard.tsx: import memo từ react, đổi thành `export const BigKeyboard = memo(function BigKeyboard({ ... }: BigKeyboardProps) { ... })`. Giữ tên export để các nơi import khác không phải đổi. Dùng so sánh nông mặc định, không viết hàm so sánh riêng. Giữ nguyên JSX, class, animKey và onPointerDown: khi id của wrongKey/pressedKey đổi thì object đổi, memo cho render và key của nút đổi nên hiệu ứng chạy lại.

2. Unit test components/little/__tests__/BigKeyboard.test.tsx (Vitest chạy môi trường node, dùng renderToStaticMarkup như các test hiện có): kiểm BigKeyboard là component memo với compare mặc định (`$$typeof === Symbol.for('react.memo')`, `compare === null`); kiểm markup có 26 nút, đúng phím mang little-key--wrong / little-key--pressed / little-key--target, và có 👇 khi hintLevel=2.

3. E2E e2e/big-keyboard-render.spec.ts cho cả balloon và meteor. Dùng seedSettings(page, { ageGroup: 'kid', lang: 'vi' }) của helpers/kr, vào /games, bấm .games-card--balloon hoặc .games-card--meteor, bấm .little-btn--go, chờ có .games-balloon-item hoặc .games-meteor-item.
 - Đếm render: trong page.evaluate, tìm thuộc tính có tiền tố `__reactProps$` trên nút .little-key. Mỗi lần BigKeyboard render, nút nhận object props mới (onPointerDown là closure mới). Qua 60 requestAnimationFrame liên tiếp, đếm số lần tham chiếu object này đổi. Phải báo l

## Cách kiểm thử

Trong typing-adventure/:
1. Nếu chưa cài: pnpm install, rồi pnpm --filter @typing-adventure/db db:generate.
2. pnpm --filter @typing-adventure/web exec vitest run BigKeyboard games-ui
3. pnpm typecheck && pnpm lint && pnpm test
4. E2E cần biến PORT là một cổng trống và Chromium của Playwright (nếu thiếu: pnpm --filter @typing-adventure/web exec playwright install chromium). Có ../.wt-env thì nạp bằng set -a && . ../.wt-env && set +a; không có thì đặt PORT trực tiếp: PORT=3100 pnpm --filter @typing-adventure/web exec playwright test big-keyboard-render
5. Kiểm tay nếu cần: mở /games, chơi từng game, dùng React DevTools Profiler; khi không gõ, BigKeyboard không xuất hiện trong các commit.

## Rủi ro

- Vitest của web chạy môi trường node, không đếm được render lại, nên bằng chứng chính nằm ở Playwright. Nếu máy không chạy được trình duyệt, QC phải ghi rõ các tiêu chí e2e chưa được kiểm, không coi unit test memo là đủ.
- Test đếm render dựa vào thuộc tính nội bộ __reactProps$ của React; nâng cấp React có thể làm hỏng test. Phần đối chứng và lỗi khi thiếu thuộc tính giúp tránh đạt giả.
- Nháy chỉ kéo dài 400 ms nên test dễ chập chờn nếu gõ và đọc DOM ở hai lệnh Playwright riêng.
- BigKeyboard có thể được dùng ở màn khác; memo không đổi hành vi, và nơi nào truyền onPress không ổn định thì chỉ không được lợi thêm.
- Component game và các vật thể trên trời vẫn render mỗi khung hình; đó là chủ ý, ngoài phạm vi phiếu. Mức cải thiện FPS hoặc pin chưa được đo.
