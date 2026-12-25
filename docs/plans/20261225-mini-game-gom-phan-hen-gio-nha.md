# Mini game: gom phần hẹn giờ, nháy phím và màn kết thúc đang chép lại ở nhiều file

## File thay đổi

- `docs/plans/20261225-gom-phan-chung-mini-game.md`
- `typing-adventure/apps/web/src/lib/timer-bag.ts`
- `typing-adventure/apps/web/src/lib/__tests__/timer-bag.test.ts`
- `typing-adventure/apps/web/src/hooks/useTimers.ts`
- `typing-adventure/apps/web/src/hooks/useKeyFlash.ts`
- `typing-adventure/apps/web/src/hooks/__tests__/useTimers.test.ts`
- `typing-adventure/apps/web/src/components/games/GameHeader.tsx`
- `typing-adventure/apps/web/src/components/games/GameEnd.tsx`
- `typing-adventure/apps/web/src/components/games/__tests__/game-shell.test.tsx`
- `typing-adventure/apps/web/src/components/games/BalloonGame.tsx`
- `typing-adventure/apps/web/src/components/games/MeteorGame.tsx`
- `typing-adventure/apps/web/src/components/games/PictureGame.tsx`
- `typing-adventure/apps/web/src/components/games/DictationGame.tsx`
- `typing-adventure/apps/web/src/components/little/LittlePlay.tsx`
- `typing-adventure/apps/web/e2e/mini-game-shell.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Timer đã chạy được bỏ khỏi danh sách chờ; clear() huỷ mọi timer còn lại, và sau clear() vẫn hẹn được timer mới. | timer-bag.test.ts với fake timers: size() về 0 sau khi timer chạy; clear() khiến callback không được gọi; later() sau clear() vẫn chạy. |
| AC-02 | Unmount component dùng useTimers thì mọi timer còn lại bị huỷ, không callback nào chạy sau đó. | useTimers.test.ts bắt cleanup của useEffect, gọi cleanup rồi tua fake timers: callback không được gọi. |
| AC-03 | 4 mini game và LittlePlay đều dùng useTimers và useKeyFlash; không file nào còn khai báo timersRef, flashRef hay flashIdRef. | Tìm 'timersRef\|flashRef\|flashIdRef' trong 5 file: 0 kết quả; mỗi file có import useTimers và useKeyFlash. |
| AC-04 | Đầu trang và màn kết thúc của 4 mini game dùng chung GameHeader và GameEnd, giữ nguyên class, nhãn, thứ tự nút; nội dung riêng của Picture và Dictation nằm giữa sao và hai nút. | game-shell.test.tsx kiểm markup: nút quay lại có aria-label, tiêu đề, bộ đếm, số sao, dòng kỷ lục mới chỉ hiện khi newBest, children đúng vị trí, nút Chơi lại đứng trước nút menu. Đọc 4 file game: không còn markup little-top hay games-end viết riêng. |
| AC-05 | Ở trò Bóng bay, gõ một chữ không có bóng thì phím đó nháy sai rồi tự hết nháy. | Playwright mini-game-shell.spec.ts: vào /games, mở Bóng bay, bấm bắt đầu, gõ ngay một chữ khi chưa có bóng; .little-key--wrong xuất hiện rồi về 0 phần tử trong 2 giây. |
| AC-06 | Từ mỗi mini game trong 4 trò, nút quay lại ở đầu trang đưa về danh sách trò chơi. | Playwright mini-game-shell.spec.ts lặp qua balloon, picture, meteor, dictation: mở thẻ, bấm nút quay lại, thấy lại .games-card. |
| AC-07 | Test hiện có vẫn đạt mà không sửa kỳ vọng. | Chạy pnpm test, pnpm typecheck, pnpm lint: đạt, 0 lỗi; git diff không đụng file test đã có trước phiếu này. |

## Vấn đề

Bốn mini game và LittlePlay cùng chép đoạn timersRef + later() + dọn timer, cùng cách nháy phím đúng/sai bằng id tăng dần rồi hẹn giờ xoá. Bốn mini game còn chép gần như nguyên phần đầu trang có nút quay lại và màn kết thúc (linh vật, sao, chơi lại, về menu). Mảng timersRef chỉ được thêm mà không bỏ id đã chạy xong, nên dài dần theo số phím gõ. Sửa một hành vi chung phải sửa ở 4–5 nơi. Nên làm sau phiếu giảm render của Thiên thạch và Bóng bay đang ở DEV để tránh xung đột.

## Cách làm

Refactor không đổi hành vi người chơi thấy. Làm sau c8b83e40 (cũng sửa DictationGame.tsx). Đọc lại code mới nhất trước khi sửa, giữ nguyên thay đổi của phiếu đó và của fdd532fb (memo BigKeyboard).

0. Viết plan `docs/plans/20261225-gom-phan-chung-mini-game.md` theo `_template.md`, trạng thái approved. Commit `test:` trước, commit code sau và không sửa file test trong commit code. Không thêm comment, dependency hay key i18n.

1. `src/lib/timer-bag.ts`: `createTimerBag()` trả `{ later(fn, ms), clear(), size() }`, giữ id trong `Set`. Khi timer chạy: xoá id khỏi Set TRƯỚC rồi mới gọi `fn`. `clear()` huỷ mọi timer và làm rỗng Set; sau `clear()` vẫn dùng tiếp được (React StrictMode chạy cleanup rồi mount lại).

2. `src/hooks/useTimers.ts`: `useTimers()` giữ một bag ổn định qua các lần render (useState khởi tạo lười hoặc useRef), có `useEffect(() => () => bag.clear(), [bag])`, trả hàm `later` có tham chiếu ổn định.

3. `src/hooks/useKeyFlash.ts`: `useKeyFlash(later, ms)` trả `[flash, show]`; `flash` là `{ key, id } | null`. `show(key)` tăng id (bắt đầu từ 1), đặt flash, hẹn xoá chỉ khi id còn khớp, và trả về id. `show` bọc useCallback để `handleKey` ổn định, không phá memo của BigKeyboard. Mỗi loại nháy (đúng, sai) dùng một lần gọi hook riêng.

4. `src/components/games/GameHeader.tsx`: props `icon`, `title`, `onBack`, `children` (bộ đếm bên phải). Giữ đúng markup: `header.little-top`, nút `little-chip` với aria-label `gameMenu`, `h1.little-title`. Component tự lấy lang từ settings store.

5. `src/components/games/GameEnd.tsx`: props `message`, `stars`, `newBest`, `onAgain`, `onBack`, `children` (nội dung riêng nằm giữa sao và hai nút). Giữ các class `games-end`, `games-end-stars`, `little-home-actions` và thứ tự nút hiện tại.

6. Bốn game: thay timersRef/later/flashRef bằng hook, thay header và màn kết thúc bằng component. id của hiệu ứng nổ (pops, blasts) và Burst lấy từ giá trị `show()` của phím đúng trả về. PictureGame truyền `games-end-words`, DictationGame truyền điểm

## Cách kiểm thử

Trong typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run timer-bag useTimers game-shell`, rồi `pnpm test`, `pnpm typecheck`, `pnpm lint`. Chạy `pnpm --filter @typing-adventure/web test:e2e mini-game-shell kr-games-hub`, và `big-keyboard-render` nếu spec này đã có trên nhánh. Kiểm tay: chơi hết một ván Bóng bay và Tranh, xem màn kết thúc, bấm Chơi lại, bấm về menu; mở chế độ bé nhỏ, gõ đúng và sai vài phím xem nháy phím và hiệu ứng nổ.

## Rủi ro

- Trùng file DictationGame.tsx với c8b83e40: phải làm sau và giữ DictationListModal của phiếu đó.
- fdd532fb đang memo BigKeyboard: nếu `later`, `show` hoặc `handleKey` đổi tham chiếu mỗi khung hình thì mất tác dụng giảm render. Nên chờ phiếu đó merge rồi chạy lại spec big-keyboard-render.
- Timer không còn bị huỷ khi voice hoặc lang đổi giữa ván, chỉ huỷ khi unmount; đây là thay đổi có chủ ý.
- Bag phải dùng lại được sau clear(), nếu không StrictMode ở chế độ dev làm hỏng hẹn giờ.
- Bộ đếm id của phím đúng và phím sai tách riêng; id hiệu ứng nổ chỉ lấy từ phím đúng để React key không trùng.
