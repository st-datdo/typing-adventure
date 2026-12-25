# clearUserLocalStores bỏ sót kết quả bài thi gõ, bé này xem và in được chứng nhận của bé khác

## File thay đổi

- `docs/plans/20261225-xoa-ket-qua-bai-thi-khi-doi-ho-so.md`
- `typing-adventure/apps/web/src/stores/typing-test-store.ts`
- `typing-adventure/apps/web/src/stores/clear-user-stores.ts`
- `typing-adventure/apps/web/src/stores/__tests__/typing-test-store.test.ts`
- `typing-adventure/apps/web/src/stores/__tests__/clear-user-stores.test.ts`
- `typing-adventure/apps/web/e2e/certificate-profile-switch.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Gọi clearAll của typing-test-store sau khi đã thi xong một bài thì bests là {}, result là null, gameState là bài mới mức easy (currentIndex 0, startTime null, isFinished false). | Vitest trong typing-test-store.test.ts: chạy play('medium', ...) đủ đạt hạng, gọi clearAll, kiểm từng trường. |
| AC-02 | Khi bests có dữ liệu, gọi clearUserLocalStores thì bests rỗng cả trong store lẫn trong localStorage khoá typingAdventure_typingTest. | Vitest trong clear-user-stores.test.ts: tạo bests, kiểm localStorage có dữ liệu trước, gọi clearUserLocalStores, kiểm store và JSON trong localStorage đều có bests là {}. |
| AC-03 | clearUserLocalStores vẫn xoá settings, daily-goal và records như trước. | Vitest trong clear-user-stores.test.ts: đặt playerName, tiến độ mục tiêu ngày và một mục history, gọi hàm, kiểm cả ba về mặc định. |
| AC-04 | Sau khi đổi từ bé A sang bé B ở /who bằng PIN hình, /typing-test/certificate?level=easy hiện thông báo chưa có chứng nhận, không hiện WPM của A và không có nút in. | Playwright certificate-profile-switch.spec.ts với API được mock: seed bests của A, xác nhận chứng nhận A hiện, đổi hồ sơ, đợi về trang /, mở trang chứng nhận và kiểm .certificate-empty hiện, .certificate và .certificate-print không có. |
| AC-05 | Tải lại trang chứng nhận khi không đổi người dùng thì chứng nhận vẫn còn, đúng WPM cũ. | Playwright cùng file: seed bests một lần, mở trang chứng nhận, page.reload(), kiểm data-field="netWpm" không đổi. |

## Vấn đề

Hàm clearUserLocalStores có nhiệm vụ xoá dữ liệu người dùng khi đăng xuất hoặc đổi hồ sơ ở trang /who. Hàm chỉ xoá settings, daily-goal và records. typing-test-store lưu `bests` vào localStorage với khoá chung `typingAdventure_typingTest`, không gắn người dùng và không có clearAll. Khi đổi từ bé A sang bé B trên cùng máy, `bests` của A vẫn còn. Certificate ghép tên và avatar của B với hạng, WPM của A.

## Cách làm

Lỗi có thật: `clearUserLocalStores` không đụng `useTypingTestStore`, còn store này persist `bests` dưới khoá chung `typingAdventure_typingTest`.

1. Viết `docs/plans/20261225-xoa-ket-qua-bai-thi-khi-doi-ho-so.md` theo `_template.md`, trạng thái approved, liệt kê đúng các file trong `files`.
2. Commit `test:` trước, gồm các test nêu ở tiêu chí. Commit `fix:` sau, không sửa file test.
3. `typing-test-store.ts`: thêm `clearAll: () => void` vào `TypingTestActions`. Cài bằng `set({ gameState: createTypingTest('easy'), result: null, bests: {} })`. Persist tự ghi `bests: {}` xuống localStorage. Không đổi `name`, `partialize`, `version`.
4. `clear-user-stores.ts`: import `useTypingTestStore` và gọi `useTypingTestStore.getState().clearAll()` cạnh các store khác. Phiếu 84760bba cũng thêm store vào file này: giữ nguyên dòng của phiếu đó.
5. Không sửa `WhoIsPlaying.tsx`, `GameEngine.tsx`, `Certificate.tsx`: hai nơi đầu đã gọi `clearUserLocalStores` sau khi đổi hồ sơ hoặc đăng xuất, Certificate đã có trạng thái `ttNoCert` khi không có best.

Test đơn vị chạy môi trường node: dùng lại mẫu `vi.resetModules()` + stub `localStorage` bằng Map + `await import()` trong `typing-test-store.test.ts`. Test của `clear-user-stores` phải import store và hàm xoá sau cùng một lần resetModules để dùng chung instance.

E2E `/who`: mock API bằng `page.route` theo mẫu `achievements-sync.spec.ts`, không cần DB. Cần mock `GET /api/auth/session` (đổi từ bé A sang bé B sau khi đăng nhập PIN), `GET /api/auth/providers` (có `child-pin`, type credentials), `GET /api/auth/csrf`, `POST /api/auth/callback/child-pin` (trả `{ url }` tuyệt đối, không có `error`) và danh sách hồ sơ con theo wrapper `lib/api/children.ts`. Seed `bests` một lần, có cờ sessionStorage như `seedSettings`; nếu không `addInitScript` sẽ nạp lại dữ liệu cũ ở mỗi lần tải trang và làm test sai.

Không thêm comment vào code. Ngoài phạm vi: `campaign-store` cũng persist khoá chung và không có clearAll; ghi nhận trong plan, không sửa ở PR này.

## Cách kiểm thử

Từ typing-adventure/:
- `pnpm --filter @typing-adventure/web exec vitest run typing-test-store clear-user-stores`
- `pnpm test`, `pnpm typecheck`, `pnpm lint`
- `pnpm --filter @typing-adventure/web test:e2e certificate-profile-switch.spec.ts`

Kiểm tay (cần DB và hai hồ sơ con): đăng nhập bé A, thi đạt hạng ở /typing-test, xem chứng nhận, tải lại trang thấy vẫn còn; vào /who đổi sang bé B, mở lại trang chứng nhận thấy trạng thái chưa có chứng nhận.

## Rủi ro

- Kết quả bài thi chỉ lưu trên máy, không có trên server. Vì vậy khi đổi hồ sơ hoặc đăng xuất, chứng nhận của bé A mất hẳn và A phải thi lại. Đây là hành vi phiếu yêu cầu; ghi rõ trong mô tả PR. Giữ chứng nhận theo từng bé cần một phiếu khác.
- bests bị trộn từ trước khi có bản sửa vẫn còn cho tới lần đổi hồ sơ hoặc đăng xuất kế tiếp.
- Trùng file clear-user-stores.ts với phiếu 84760bba: làm sau phiếu đó và giữ cả hai lời gọi.
- E2E phụ thuộc cách mock luồng signIn của NextAuth v5; mock thiếu providers hoặc csrf thì signIn sẽ điều hướng trang thay vì trả kết quả.
