# Mục tiêu hằng ngày: gộp việc ghi localStorage thay vì ghi đồng bộ ở mỗi phím gõ

## File thay đổi

- `docs/plans/20261224-gop-ghi-muc-tieu-hang-ngay.md`
- `typing-adventure/apps/web/src/lib/throttled-persist-storage.ts`
- `typing-adventure/apps/web/src/lib/__tests__/throttled-persist-storage.test.ts`
- `typing-adventure/apps/web/src/stores/daily-goal-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/daily-goal-store.test.ts`
- `typing-adventure/apps/web/src/components/game/DailyGoalStatus.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Gõ 100 phím cách đều nhau 100 ms (10 giây) tạo ít nhất 1 và tối đa 10 lần ghi khoá typingAdventure_dailyGoal; phím đến liên tục không làm lần ghi bị hoãn mãi. | daily-goal-store.test.ts: fake timers, gọi recordKeystroke 100 lần, tăng 100 ms mỗi lần, đếm setItem của khoá trên localStorage giả trong lúc đang gõ. |
| AC-02 | Dữ liệu đang chờ được ghi ngay khi visibilitychange chuyển sang hidden và khi có pagehide; không có dữ liệu chờ thì không ghi thêm. | daily-goal-store.test.ts: stub window/document bằng EventTarget, gõ vài phím, phát từng sự kiện mà không tăng timer, kiểm localStorage có activeMs mới nhất; phát lại lần nữa thì số lần ghi không tăng. |
| AC-03 | Phím làm đạt mục tiêu trả về true, đặt celebratedAt và ghi ngay lastGoalDate cùng goalStreak xuống localStorage; dismissCelebration đưa celebratedAt về null. | daily-goal-store.test.ts: gõ đến đủ 5 phút với goalMinutes = 5, đọc localStorage ngay sau phím đạt mục tiêu mà không tăng timer, rồi gọi dismissCelebration. |
| AC-04 | Tải lại sau khi ghi giữ nguyên activeMs, goalStreak và lastGoalDate; dữ liệu lưu theo định dạng cũ vẫn đọc được. | daily-goal-store.test.ts: ghi xong thì vi.resetModules, import lại store với cùng localStorage giả và so progress; thêm ca nạp sẵn JSON dạng {state:{progress},version:0}. |
| AC-05 | clearAll khi đang có lần ghi chờ sẽ ghi ngay trạng thái rỗng; timer cũ hoặc pagehide sau đó không khôi phục dữ liệu của người dùng cũ. | daily-goal-store.test.ts: gõ phím, gọi clearAll, kiểm localStorage đã rỗng tiến độ, tăng timer 10 giây và phát pagehide, kiểm lại vẫn rỗng. |
| AC-06 | Giá trị cấp cho vòng mục tiêu đổi tối đa khoảng 1 lần mỗi giây khi gõ, và cho cùng phần trăm, cùng số phút như activeMs gốc. | daily-goal-store.test.ts: đếm số giá trị khác nhau của selectRingActiveMs qua 100 phím trong 10 giây (tối đa 11); so goalPercentOf và số phút với activeMs gốc ở nhiều mốc và nhiều mục tiêu. |
| AC-07 | GameEngine không còn đăng ký cả object progress; vòng mục tiêu, chuỗi ngày, khoá trò chơi theo mục tiêu và ăn mừng 4 giây vẫn được nối đúng. | Đọc GameEngine.tsx và DailyGoalStatus.tsx: chỉ có selector trả giá trị nguyên thuỷ, goalMet vẫn dùng cho isLockedByGoal, effect dismissCelebration còn nguyên; daily-goal-ring.test.tsx, typecheck và lint đều qua. |

## Vấn đề

useGameEngine gọi recordKeystroke cho mọi phím. Store daily-goal dùng persist với localStorage và gọi set() mỗi lần, nên mỗi phím đều tuần tự hoá JSON và ghi localStorage đồng bộ trên luồng chính, ngay trước khi xử lý ký tự và phát âm thanh. GameEngine cũng đăng ký cả object progress nên mỗi phím thêm một lần cập nhật chỉ để vẽ vòng mục tiêu.

## Cách làm

Giữ nguyên luật trong packages/game-engine và giữ chữ ký recordKeystroke. Không sửa useGameEngine.ts: file này đang có hai phiếu khác sửa, và hook không cần biết việc ghi được gộp.

0. Viết docs/plans/20261224-gop-ghi-muc-tieu-hang-ngay.md theo _template.md, trạng thái approved, liệt kê đủ file bên dưới. Commit `test:` trước, rồi mới commit code. Không thêm comment vào code, không thêm dependency.

1. Tạo apps/web/src/lib/throttled-persist-storage.ts, export `createThrottledPersistStorage<S>(base: PersistStorage<S>, delayMs: number)`, trả về một PersistStorage<S> có thêm `flush()`.
   - `setItem(name, value)` chỉ giữ giá trị mới nhất trong `pending` (chưa JSON.stringify). Nếu chưa có timer thì đặt setTimeout(flush, delayMs). Đây là throttle ghi ở cuối nhịp, KHÔNG phải debounce: phím mới không được đặt lại timer, nếu không gõ liên tục sẽ không bao giờ ghi.
   - `flush()` huỷ timer, lấy pending ra rồi đặt về null, sau đó gọi base.setItem. Không có pending thì không ghi. Bọc base.setItem bằng try/catch để lỗi quota không làm hỏng xử lý phím.
   - `getItem(name)` trả giá trị pending nếu đang chờ cho đúng name, ngược lại gọi base.getItem.
   - `removeItem(name)` huỷ timer và pending rồi gọi base.removeItem.

2. Sửa stores/daily-goal-store.ts:
   - Tạo base bằng `createJSONStorage(() => localStorage)`, có kiểu khớp với partialize `{ progress }`. Khi SSR base là undefined thì storage cũng để undefined như hiện nay. Bọc base với delay 2000 ms. Giữ nguyên tên khoá typingAdventure_dailyGoal, định dạng JSON và partialize.
   - recordKeystroke: set() như cũ, nếu justReached thì gọi flush() ngay sau set.
   - clearAll: set() về rỗng rồi flush() ngay. Giá trị rỗng thay giá trị cũ trong pending, timer cũ bị huỷ và dữ liệu rỗng được ghi đồng bộ.
   - Ở cấp module, khi có window và document: đăng ký `pagehide` trên window và `visibilitychange` trên document (chỉ flush khi visibilityState === 'hidden').
   - Export selector thuần `selectRingActiveMs(state, today)` = activeMsToday(sta

## Cách kiểm thử

Chạy trong typing-adventure/:
- pnpm --filter @typing-adventure/db db:generate (nếu client Prisma chưa được tạo)
- pnpm --filter @typing-adventure/web exec vitest run throttled-persist-storage daily-goal
- pnpm test
- pnpm typecheck
- pnpm lint (0 lỗi)

Kiểm tay nếu chạy được app: pnpm dev, mở trang chủ, gõ liên tục 10 giây và xem khoá typingAdventure_dailyGoal trong DevTools chỉ đổi khoảng 2 giây một lần. Tải lại trang ngay sau khi gõ, tiến độ vẫn còn.

## Rủi ro

- Trình duyệt sập hoặc bị tắt đột ngột mà không phát pagehide/visibilitychange thì có thể mất tối đa khoảng 2 giây tiến độ.
- Dùng nhầm debounce sẽ khiến gõ liên tục không được ghi; tiêu chí 1 chặn lỗi này.
- Khi SSR không có localStorage, window, document: phải kiểm trước khi bọc storage và đăng ký sự kiện.
- GameEngine vẫn đăng ký cả game-store nên vẫn render lại theo phím; phiếu này chỉ bỏ phần do mục tiêu ngày gây ra.
- GameEngine.tsx trùng với phiếu 23cf4d72, nên làm sau phiếu đó và chỉ sửa phần mục tiêu ngày.
- Nhiều tab cùng mở vẫn theo kiểu lần ghi cuối thắng như hiện nay, không xử lý trong phiếu này.
