# Hồ sơ và Bạn bè ghi cứng chữ ngoài i18n, phần lịch sử đua hiện tiếng Việt không dấu

## File thay đổi

- `docs/plans/20261225-i18n-ho-so-ban-be.md`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/src/lib/level-label.ts`
- `typing-adventure/apps/web/src/lib/last-active.ts`
- `typing-adventure/apps/web/src/lib/__tests__/level-label.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/last-active.test.ts`
- `typing-adventure/apps/web/src/components/social/RaceHistory.tsx`
- `typing-adventure/apps/web/src/components/social/LevelRecords.tsx`
- `typing-adventure/apps/web/src/components/social/__tests__/RaceHistory.test.tsx`
- `typing-adventure/apps/web/src/components/social/__tests__/LevelRecords.test.tsx`
- `typing-adventure/apps/web/src/app/(social)/profile/[id]/page.tsx`
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Với lang vi, phần lịch sử đua hiện tiêu đề, thắng/thua và các cột thứ hạng, chính xác, cấp độ, ngày bằng tiếng Việt có dấu; không còn 'Lich su dua', 'Thu hang', 'Ngay', 'Acc', 'Level'. | RaceHistory.test.tsx render với lang='vi', kiểm các nhãn có dấu xuất hiện và các chuỗi cũ không còn trong tiêu đề và đầu cột. |
| AC-02 | Với lang en, cùng phần lịch sử đua hiện hoàn toàn bằng tiếng Anh. | RaceHistory.test.tsx render với lang='en', kiểm tiêu đề, thắng/thua và các đầu cột khớp giá trị trong en.ts. |
| AC-03 | Mức độ ở lịch sử đua và ở kỷ lục theo cấp độ hiện theo lvEasy, lvMedium, lvHard ở cả hai ngôn ngữ; mức độ lạ hiện nguyên giá trị và không làm hỏng trang. | level-label.test.ts kiểm ba mức ở vi/en và một giá trị lạ; RaceHistory.test.tsx và LevelRecords.test.tsx kiểm nhãn trong HTML đã render. |
| AC-04 | Lần hoạt động cuối ở trang bạn bè hiện hôm nay, hôm qua, số ngày trước (2–6 ngày) theo ngôn ngữ đang chọn; từ 7 ngày hiện ngày theo locale; null trả về '—'. | last-active.test.ts truyền now cố định, kiểm các mốc 0, 1, 2, 6, 7 ngày và null ở cả vi và en. |
| AC-05 | Trang hồ sơ, trang bạn bè và các component, hàm tách ra từ chúng chỉ dùng lang === 'vi' để chọn locale ngày, không để chọn chuỗi hiển thị. | Tìm lang === 'vi' trong hai page.tsx, RaceHistory.tsx, LevelRecords.tsx, last-active.ts, level-label.ts; mọi kết quả đều là tham số locale của định dạng ngày. |
| AC-06 | Mọi khoá mới có ở cả vi.ts và en.ts, typecheck, lint và toàn bộ test đạt. | Trong typing-adventure chạy pnpm typecheck, pnpm lint, pnpm test; đối chiếu khoá mới trong diff của vi.ts và en.ts. |

## Vấn đề

Phần lịch sử đua ở trang hồ sơ tự chọn chữ bằng lang === 'vi' thay vì dùng t(), và hiện tiếng Việt không dấu: "Lich su dua", "Thu hang", "Ngay". Cột "Acc", "Level", nhãn "W / L" và mức độ easy/medium/hard luôn là tiếng Anh. Trang bạn bè cũng ghi cứng "Hôm nay", "Hôm qua", "ngày trước" trong formatLastActive. Cách này trái quy ước đặt mọi chuỗi trong vi.ts và en.ts. Phiếu cũ về ghi cứng tiếng Việt chỉ nói tới màn đua, sảnh chờ và báo đồng bộ.

## Cách làm

Làm sau phiếu 106b5d55. Phiếu đó dự kiến tạo components/social/RaceHistory.tsx cùng test, và sửa trang hồ sơ. Đọc lại code sau khi phiếu đó đã vào nhánh; phần nào đã đạt thì giữ nguyên, không tạo component hay khoá trùng.

1. Viết docs/plans/20261225-i18n-ho-so-ban-be.md theo _template.md, đánh dấu approved. Commit `test:` trước, commit sửa code sau và không sửa file test trong commit `feat:`.

2. Lịch sử đua: dùng RaceHistory.tsx đã có. Nếu chưa có thì tách phần bảng từ profile/[id]/page.tsx thành component thuần nhận `lang` và `results`. Mọi chữ qua t()/tReplace(): tiêu đề, dòng thắng/thua, cột Thứ hạng, Chính xác, Cấp độ, Ngày. Dùng lại khoá hợp nghĩa: thAcc, thDate, ttLevel ('Cấp độ'). KHÔNG dùng thLevel vì bản vi của nó vẫn là 'Level'; cũng không đổi thLevel vì HistoryPanel đang dùng. Chỉ thêm khoá mới khi chưa có khoá tương đương (tiêu đề, thứ hạng, thắng/thua dạng '{0} thắng / {1} thua' và '{0} W / {1} L'). WPM giữ nguyên ở cả hai ngôn ngữ.

3. Mức độ: ánh xạ easy/medium/hard sang lvEasy/lvMedium/lvHard trong lib/level-label.ts với hàm levelLabel(lang, level); giá trị lạ trả về nguyên văn. Nếu phiếu trước đã có hàm tương đương thì dùng lại nó. Dùng cho RaceHistory và phần kỷ lục.

4. Kỷ lục theo cấp độ: tách khối ba ô trong trang hồ sơ thành components/social/LevelRecords.tsx (props `lang`, `bestWpm`), nhãn là `{levelLabel(lang, lvl)} WPM`, giữ nguyên class và bố cục.

5. Bạn bè: chuyển formatLastActive sang lib/last-active.ts, hàm thuần formatLastActive(lang, dateStr, now: Date). Thêm ba khoá lastActiveToday, lastActiveYesterday, lastActiveDaysAgo ('{0} ngày trước' / '{0}d ago') vào vi.ts và en.ts. Giữ ngưỡng 0/1/<7 ngày, dấu '—' khi null và toLocaleDateString theo locale vi-VN/en-US. Trang bạn bè gọi hàm này với new Date().

lang === 'vi' chỉ còn được dùng để chọn locale cho toLocaleDateString. Không sửa các chuỗi khác như 'Best WPM', 'Max Streak' trong vi.ts, chúng ngoài phạm vi. Không thêm comment, không thêm dependency.

## Cách kiểm thử

Trong typing-adventure: chạy pnpm typecheck, pnpm lint và pnpm test. Nếu có DB local và dữ liệu mẫu: chạy pnpm dev, mở /profile/<id> của người có kết quả đua và /friends của tài khoản có bạn bè, đổi ngôn ngữ vi/en trong cài đặt rồi xem lại lịch sử đua, kỷ lục theo cấp độ và lần hoạt động cuối.

## Rủi ro

Trùng việc với phiếu 106b5d55 ở RaceHistory, trang hồ sơ và khoá i18n, nên phải làm sau và dùng lại phần đã có. vi.ts và en.ts đang được nhiều phiếu khác sửa, dễ xung đột khi merge; chỉ thêm khoá, không sắp xếp lại. Nhãn lvEasy/lvMedium/lvHard có emoji nên dài hơn chữ cũ; cần xem ô kỷ lục trên màn hình hẹp. Test định dạng ngày nên dùng giờ giữa ngày để không lệch theo múi giờ của máy.
