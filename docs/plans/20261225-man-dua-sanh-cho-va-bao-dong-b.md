# Màn đua, sảnh chờ và báo đồng bộ ghi cứng tiếng Việt, bỏ qua lựa chọn ngôn ngữ

## File thay đổi

- `docs/plans/20261224-i18n-man-dua.md`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/app/(multiplayer)/lobby/page.tsx`
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`
- `typing-adventure/apps/web/src/components/multiplayer/PlayerList.tsx`
- `typing-adventure/apps/web/src/components/auth/SyncIndicator.tsx`
- `typing-adventure/apps/web/src/components/social/RaceHistory.tsx`
- `typing-adventure/apps/web/src/app/(social)/profile/[id]/page.tsx`
- `typing-adventure/apps/web/src/components/multiplayer/__tests__/multiplayer-i18n.test.tsx`
- `typing-adventure/apps/web/src/components/auth/__tests__/SyncIndicator.test.tsx`
- `typing-adventure/apps/web/src/components/social/__tests__/RaceHistory.test.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi lang là 'en', sảnh chờ (chưa đăng nhập, menu, trong phòng) hiện nhãn tiếng Anh, không có chữ tiếng Việt, kể cả aria-label. | multiplayer-i18n.test.tsx: render LobbyPage với lang 'en' ở ba trạng thái, tên người chơi giả không dấu; so với t('en', ...) và khẳng định HTML không khớp regex ký tự tiếng Việt có dấu. |
| AC-02 | Khi lang là 'en', trang đua ở các trạng thái COUNTDOWN, RACING, FINISHED, WAITING và đang kết nối không có chữ tiếng Việt; người chơi hiện tại có nhãn '(you)' trong PlayerList và bảng kết quả. | multiplayer-i18n.test.tsx: render RacePage với state giả cho từng trạng thái, kiểm nhãn tiếng Anh và regex ký tự có dấu. |
| AC-03 | Mã nguồn sảnh chờ, trang đua, PlayerList, SyncIndicator, RaceHistory và trang hồ sơ không còn chuỗi tiếng Việt ghi cứng; thẻ về đích và các tab tạo/vào phòng lấy chữ qua t() hoặc tReplace(). | Test đọc nội dung sáu file và khẳng định không có ký tự tiếng Việt có dấu; QC đọc JSX thẻ về đích và hai tab để xác nhận không còn nhãn ghi cứng như 'Accuracy', 'Time', 'Copied'. |
| AC-04 | SyncIndicator hiện nhãn theo ngôn ngữ đang chọn cho saved, syncing, offline; vẫn không hiện gì khi idle hoặc chưa đăng nhập. | SyncIndicator.test.tsx: render ba status với 'vi' và 'en', so với t(); kiểm chuỗi rỗng khi idle và khi session null. |
| AC-05 | Mục lịch sử đua ở hồ sơ hiện 'Lịch sử đua', 'Thứ hạng', 'Ngày' đủ dấu khi chọn tiếng Việt, và tiếng Anh khi chọn English; số trận thắng/thua, huy chương và số liệu từng dòng giữ như cũ. | RaceHistory.test.tsx: render với 'vi' và 'en' cho dữ liệu có hạng 1, 2 và 4; kiểm tiêu đề, số thắng/thua, huy chương, '#4', WPM. |
| AC-06 | Trang hồ sơ và RaceHistory chỉ dùng lang === 'vi' để chọn locale cho toLocaleDateString. | QC tìm lang === 'vi' trong hai file; mọi kết quả phải nằm trong lời gọi toLocaleDateString. |
| AC-07 | Mọi khoá mới có ở cả vi.ts và en.ts với cùng bộ tham số {0}, {1}; typecheck, lint và test đều qua. | Test so tập khoá của vi và en và tập tham số của các khoá mới; chạy pnpm typecheck, pnpm lint, pnpm test trong typing-adventure/. |

## Vấn đề

Sảnh chờ và trang đua ghi thẳng chuỗi tiếng Việt lẫn vài chữ tiếng Anh trong JSX, không gọi t(). SyncIndicator cũng dùng bảng nhãn tiếng Việt cố định. Trang hồ sơ có t() nhưng mục lịch sử đua lại dùng điều kiện lang tại chỗ, với tiếng Việt mất dấu: 'Lich su dua', 'Thu hang', 'Ngay'. Cách làm này trái quy ước i18n trong CLAUDE.md (mỗi khoá có ở cả vi.ts và en.ts).

## Cách làm

Chỉ đổi cách lấy chữ hiển thị. Không đổi luật đua, socket, className, emoji hay bố cục.

1. Viết docs/plans/20261224-i18n-man-dua.md theo docs/plans/_template.md, trạng thái approved. Commit `test:` trước, rồi commit `fix:`.

2. Thêm khoá vào CẢ packages/i18n/src/vi.ts và en.ts, trong nhóm `// Multiplayer` cạnh navMultiplayer. Dùng tiền tố `mp` cho sảnh/đua, `sync` cho đồng bộ, `profileRace` cho lịch sử đua. Bản vi giữ nguyên câu đang hiện, chỉ dịch chữ Anh lẫn vào: 'Copied' -> 'Đã chép', 'Copy' -> 'Chép', 'Multiplayer Race' -> 'Đua tốc độ', 'Về lobby' -> 'Về sảnh chờ', 'Offline' -> 'Mất mạng', 'DC' -> 'Mất kết nối', 'DNF' -> 'Chưa xong'. Số liệu động dùng tReplace với {0}, {1}, không nối chuỗi. Tái dùng khoá có sẵn khi đúng nghĩa: lbYou, adaptLvEasy/adaptLvMedium/adaptLvHard, lblAccuracy, lblTime, profilePlayer, thAcc, thLevel, thDate, lbColWpm. Xem giá trị trong vi.ts trước khi dùng lại.

3. lobby/page.tsx: lấy `lang` bằng useSettingsStore((s) => s.lang) ở đầu component, trước mọi return sớm. LEVELS giữ labelKey kiểu TranslationKey thay cho label. Thay mọi chuỗi, gồm nhãn nút quay lại (aria-label), placeholder, trạng thái người chơi và thông báo đang kết nối. Truyền `lang` cho LoadingScreen vì mặc định của nó là 'vi'.

4. race/[roomId]/page.tsx: làm trên bản đã có thay đổi của phiếu efb6ee1f và ab67c031, chỉ sửa chuỗi. Phủ đủ COUNTDOWN, RACING, thẻ về đích, FINISHED, đang kết nối, WAITING. Tên dự phòng 'Player' dùng profilePlayer.

5. PlayerList.tsx: ' (bạn)' cũng ghi cứng và hiện trong trang đua, nên phải sửa; đọc lang từ store và dùng lbYou. CountdownTimer và RaceTrack chỉ có 'GO!'/'WPM', giữ nguyên.

6. SyncIndicator.tsx: thay bảng nhãn bằng bảng khoá TranslationKey theo status, gọi t(lang, key).

7. Tách section lịch sử đua của trang hồ sơ thành components/social/RaceHistory.tsx, nhận props `lang` và `results`, giữ nguyên markup, class và cách tính thắng/thua. Lý do tách: trang tải dữ liệu trong useEffect nên không kiểm được bằng render tĩnh. Dùng khoá cho tiê

## Cách kiểm thử

Trong typing-adventure/: pnpm install; pnpm --filter @typing-adventure/db db:generate; pnpm typecheck; pnpm lint (0 error); pnpm test. Chạy riêng test mới: pnpm --filter @typing-adventure/web exec vitest run multiplayer-i18n SyncIndicator RaceHistory.
Nếu có DB local, kiểm thêm bằng tay: pnpm --filter @typing-adventure/web dev:ws, chọn English, đăng nhập hai tài khoản ở hai trình duyệt, tạo và vào phòng, đua tới bảng kết quả; đổi sang tiếng Việt rồi mở hồ sơ của người vừa đua.

## Rủi ro

- Trùng file với phiếu đang chạy: trang đua có cả efb6ee1f và ab67c031, còn vi.ts/en.ts có 7a74aec6. Trường after chỉ ghi được một phiếu; cần lấy nhánh chính mới nhất và giữ nguyên logic của các phiếu kia khi gộp.
- Thông báo lỗi từ server (state.error, ví dụ 'Room not found') vẫn là tiếng Anh với người dùng tiếng Việt. Phần này ngoài phạm vi vì phải ánh xạ mã lỗi ở MultiplayerProvider và server; nên mở phiếu riêng.
- Tên người chơi là dữ liệu người dùng, có thể chứa dấu tiếng Việt khi chọn English; không tính là lỗi.
- Nhãn tiếng Việt dài hơn chữ viết tắt (DC, DNF) có thể làm chật dòng kết quả trên màn hẹp; giữ nhãn ngắn.
- Gọi hook sau return sớm sẽ gây lỗi React, nên đọc lang ở đầu component.
