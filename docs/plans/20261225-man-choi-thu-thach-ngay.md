# Plan: Màn chơi thử thách hằng ngày

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `docs/plans/20261225-api-thu-thach-hang-ngay-khong.md`

## Mục tiêu
- User nhóm big (hoặc chưa chọn nhóm) đã đăng nhập chơi được thử thách ngày ở `/daily`, xem bảng xếp hạng ngày/tuần, toàn cầu/bạn bè.
- Server phát vé có chữ ký khi bắt đầu; log phím dài hơn thời gian thật từ lúc phát vé bị từ chối.
- Không làm: đổi schema, dependency hay biến môi trường mới, sửa route leaderboard, phân tích nhịp gõ, công tắc ẩn khỏi bảng toàn cầu.

## Tiêu chí
- DCU-01: log dài hơn thời gian thật từ lúc phát đề thì 400, không ghi DB; bằng hoặc ngắn hơn thì chấm và lưu.
- DCU-02: vé gắn với user và ngày; vé thiếu, bị sửa, của người khác, ở tương lai hoặc quá 30 phút thì 400; thiếu `AUTH_SECRET` thì 500; lượt qua nửa đêm lưu vào ngày trong vé.
- DCU-03: wrapper `lib/api` gọi đúng method, đường dẫn, body, query; component không gọi `fetch`.
- DCU-04: gõ xong nộp đúng một lần cả log lẫn vé, hiện điểm của server; lỗi mạng hoặc 5xx thì nộp lại được cùng log và vé.
- DCU-05: 409 từ start hoặc submit hiện thông báo đã chơi hôm nay, bảng xếp hạng vẫn hiện.
- DCU-06: đổi tab gọi đúng `period` và `scope`; dòng của mình luôn hiện đúng một lần.
- DCU-07: kid không thấy lối vào và không dùng được `/daily`, khách được mời đăng nhập, cả hai không gọi API daily; đủ chữ vi và en.

## File thay đổi
- `docs/plans/20261225-api-thu-thach-hang-ngay-khong.md`: plan của PTL
- `docs/plans/20261225-man-choi-thu-thach-ngay.md`: plan này
- `typing-adventure/apps/web/src/lib/daily-ticket.ts`: phát và kiểm vé
- `typing-adventure/apps/web/src/lib/daily-challenge-errors.ts`: thông báo lỗi dùng chung server và client
- `typing-adventure/apps/web/src/lib/daily-run.ts`: trạng thái lượt gõ và log phím
- `typing-adventure/apps/web/src/lib/__tests__/daily-ticket.test.ts`, `typing-adventure/apps/web/src/lib/__tests__/daily-run.test.ts`, `typing-adventure/apps/web/src/lib/__tests__/daily-challenge-i18n.test.ts`: test
- `typing-adventure/apps/web/src/app/api/daily-challenge/route.ts`: nhận và kiểm vé
- `typing-adventure/apps/web/src/app/api/daily-challenge/start/route.ts`: phát vé
- `typing-adventure/apps/web/src/app/api/daily-challenge/__tests__/daily-challenge-post.test.ts`, `typing-adventure/apps/web/src/app/api/daily-challenge/start/__tests__/daily-challenge-start.test.ts`: test route
- `typing-adventure/apps/web/src/lib/api/daily-challenge.ts`, `typing-adventure/apps/web/src/lib/api/index.ts`, `typing-adventure/apps/web/src/lib/api/__tests__/daily-challenge.test.ts`: wrapper và test
- `typing-adventure/apps/web/src/app/(social)/daily/page.tsx`: trang
- `typing-adventure/apps/web/src/components/daily/DailyChallenge.tsx`, `typing-adventure/apps/web/src/components/daily/DailyLeaderboard.tsx`: màn chơi và bảng xếp hạng
- `typing-adventure/apps/web/src/components/daily/__tests__/daily-views.test.tsx`: test render, thêm ngoài plan PTL vì sandbox không chạy được E2E
- `typing-adventure/apps/web/src/components/layout/SideNav.tsx`: lối vào
- `typing-adventure/apps/web/src/styles/social.css`: style
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: khoá `dc*`
- `typing-adventure/apps/web/e2e/daily-challenge.spec.ts`: E2E

## Interface chạm tới
- `POST /api/daily-challenge/start` không có input, trả `{ dayKey, ticket }`; lỗi 401, 409, 429, 500.
- `POST /api/daily-challenge` thêm `ticket` bắt buộc; ngày chấm lấy từ vé.
- Dùng `AUTH_SECRET` sẵn có để ký vé, không có khoá mặc định.

## Rủi ro chấp nhận
- Vé chỉ chặn log khai dài hơn thời gian thật. Script chờ đủ lâu rồi gửi log nhịp đều dưới 200 WPM vẫn qua, vì đề là công khai.
- User xin được nhiều vé và xem trước đề; chỉ kết quả nộp đầu tiên được lưu.

## Cách kiểm
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` đạt.
- `pnpm --filter @typing-adventure/web test:e2e daily-challenge kr-sidenav` đạt (cần trình duyệt).

## Lịch sử
- v1 2026-12-25 16:08: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 3; phần giao diện lấy theo danh sách file, bảng Requirements và mục Rủi ro.
