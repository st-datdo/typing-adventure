# prevBestWpm trong CelebrationModal không phải kỷ lục trước, báo "kỷ lục mới" cả khi chỉ bằng

## File thay đổi

- `docs/plans/20261224-ky-luc-moi-khi-chi-bang.md`
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`
- `typing-adventure/apps/web/e2e/kr-result.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Kỷ lục 30 WPM, ván mới 30 WPM: không hiện "kỷ lục mới" và không hiện dòng còn thiếu. | Vitest CelebrationModal.test.tsx: setState bestWpm.easy=30, render wpm 30, HTML không chứa class new-record và record-close. |
| AC-02 | Kỷ lục 30 WPM, ván mới 31 WPM: hiện "kỷ lục mới". | Vitest: bestWpm.easy=30, render wpm 31, HTML chứa class new-record. |
| AC-03 | Ván đầu tiên (kỷ lục 0) có WPM > 0 hiện "kỷ lục mới"; WPM = 0 thì không hiện. | Vitest: bestWpm.easy=0, render wpm 12 có new-record, render wpm 0 không có. |
| AC-04 | Kỷ lục 30 WPM, ván mới 27 WPM: hiện dòng còn thiếu 3 WPM, không hiện "kỷ lục mới". | Vitest: bestWpm.easy=30, render wpm 27, HTML chứa record-close với đúng chuỗi tReplace('vi','celAlmostRecord',3) và không chứa new-record. |
| AC-05 | Trong ván chơi thật đầu tiên, lời khen "kỷ lục mới" vẫn còn sau khi store đã cập nhật kỷ lục của ván đó. | E2E kr-result.spec.ts: ageGroup big, kỷ lục trống, chơi hết ván, chờ localStorage typingAdventure_records có totalGames=1, rồi kiểm .new-record vẫn hiển thị. Nếu môi trường không chạy được Playwright, đọc code xác nhận prevBestWpm được chụp một lần bằng initializer của useState và ghi rõ là chưa chạy e2e. |
| AC-06 | Trong ván chơi thật có kỷ lục cũ cao hơn hẳn, không hiện "kỷ lục mới". | E2E kr-result.spec.ts: seed bestWpm của cả ba level là 99999, chơi hết ván, .new-record có số lượng 0. Nếu không chạy được Playwright, ghi rõ và dựa vào ca Vitest 27/30. |

## Vấn đề

`prevBestWpm` đọc `records.bestWpm` từ store, nhưng `useGameEngine` cập nhật kỷ lục ngay khi ván kết thúc, nên sau đó giá trị này đã gồm cả ván hiện tại. Vì vậy code phải so `>=`, khiến ván chỉ bằng kỷ lục cũ cũng hiện "kỷ lục mới". `updateRecords` đã trả về `isNewBestWpm` tính đúng (`>`) nhưng `useGameEngine` bỏ qua giá trị đó.

## Cách làm

Chụp kỷ lục trước khi cập nhật ngay trong CelebrationModal, không sửa useGameEngine.ts và records-store.ts (hai phiếu đang chạy đang sửa các file đó).

Vì sao đúng: modal mount trong cùng commit với `result && showCelebration`, còn updateRecords chạy trong useEffect sau commit đó. Lần render đầu của modal vì vậy vẫn thấy kỷ lục cũ. startGame đặt result=null nên modal unmount giữa các ván và mỗi ván chụp lại.

Các bước:
1. Tạo docs/plans/20261224-ky-luc-moi-khi-chi-bang.md theo _template.md, trạng thái approved, liệt kê đúng các file trong plan này.
2. Commit `test:` trước. Trong CelebrationModal.test.tsx thêm describe về kỷ lục: đặt `useRecordsStore.setState` với bestWpm.easy, dọn bằng clearAll() ở beforeEach/afterEach, rồi render với result.wpm tương ứng. Kiểm class `new-record` và `record-close`. Trong e2e/kr-result.spec.ts thêm hai ca chơi thật (xem tiêu chí 5 và 6), seed localStorage key `typingAdventure_records` dạng `{ state: { records, history: [], unlockedAchievements: [] }, version: 0 }` bằng addInitScript trước page.goto; records phải đủ mọi trường của UserRecord. Dùng ageGroup 'big' để có thống kê tốc độ.
3. Commit `fix:` sửa CelebrationModal.tsx: thay prevBestWpm bằng `const [prevBestWpm] = useState(() => useRecordsStore.getState().records.bestWpm[gameState.level] ?? 0)`, và đổi so sánh thành `result.wpm > 0 && result.wpm > prevBestWpm`. Phải dùng getState() trong initializer, không lấy từ selector: renderToStaticMarkup dùng state khởi tạo của zustand nên test sẽ không thấy giá trị setState. Giữ selector `records` cho totalGames và dayStreak để hai số này vẫn cập nhật sau ván.

Không chỉ đổi `>=` thành `>` mà vẫn đọc kỷ lục trực tiếp: sau effect kỷ lục bằng ván hiện tại, lời khen sẽ biến mất. Không thêm dependency, không thêm comment.

## Cách kiểm thử

Trong typing-adventure/:
- pnpm --filter @typing-adventure/web exec vitest run CelebrationModal
- pnpm test, pnpm typecheck, pnpm lint (0 error)
- pnpm --filter @typing-adventure/web test:e2e kr-result (cần trình duyệt Playwright và môi trường app)
Kiểm tay: xoá localStorage, chơi một ván thì thấy "kỷ lục mới" và dòng này không biến mất khi modal còn mở.

## Rủi ro

- Cách chụp dựa vào việc updateRecords chạy sau khi modal mount. Phiếu 5cf97522 đang sửa chỗ ghi kỷ lục: nếu chuyển việc ghi ra khỏi useEffect, sang trước lúc modal render, thì ván mới sẽ không còn hiện kỷ lục mới. Ca e2e ván đầu tiên bắt được lỗi này.
- Người dùng đăng nhập mà dữ liệu server tải xong sau khi modal mở: modal vẫn so với kỷ lục local lúc kết thúc ván. Chấp nhận được.
- Vitest chạy môi trường node nên chỉ kiểm được lần render đầu; hành vi sau effect cần e2e.
