# Trang Bạn bè: mỗi thao tác tải lại cả hai danh sách và thay toàn trang bằng màn chờ

## File thay đổi

- `docs/plans/20261225-ban-be-khong-tai-lai-toan-trang.md`
- `typing-adventure/apps/web/src/lib/friend-lists.ts`
- `typing-adventure/apps/web/src/lib/__tests__/friend-lists.test.ts`
- `typing-adventure/apps/web/src/app/(social)/friends/page.tsx`
- `typing-adventure/apps/web/e2e/friends-actions.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | LoadingScreen chỉ hiện ở lần tải đầu; sau khi chấp nhận, từ chối, huỷ, xoá bạn hoặc gửi lời mời thì không hiện lại, kể cả khi GET nền đang chờ. | E2E friends-actions: làm chậm các GET sau lần tải đầu, thực hiện từng thao tác và kiểm .social-loading có số lượng 0 trong lúc GET còn chờ. Đọc page.tsx: không còn setLoading(true). |
| AC-02 | Từ chối và huỷ lời mời thành công thì mục đó biến mất, không phát sinh GET /api/friends hay GET /api/friends/requests. | E2E: lấy mốc log sau lần tải đầu, bấm Từ chối rồi Huỷ, kiểm log sau mốc chỉ có các DELETE /api/friends/<id> và mục không còn trên trang. |
| AC-03 | Xoá bạn thành công thì bạn đó biến mất và số trên tab Bạn bè giảm 1, không gọi lại GET /api/friends/requests. | E2E: chấp nhận hộp confirm, kiểm danh sách, nhãn tab và log sau mốc không có GET /api/friends/requests. |
| AC-04 | Chấp nhận lời mời thành công thì lời mời biến mất ngay và số trên tab Lời mời giảm; GET /api/friends chạy nền rồi số trên tab Bạn bè tăng đúng. Chấp nhận hai lời mời liên tiếp vẫn cho số cuối đúng. | E2E: hai lời mời đến, làm phản hồi GET /api/friends đầu về sau phản hồi thứ hai, bấm Chấp nhận cả hai; kiểm số cuối trên hai tab và log không có GET /api/friends/requests. |
| AC-05 | Gửi lời mời thành công: form vẫn là phần tử cũ trên trang, ô email được xoá trống và còn con trỏ khi gửi bằng Enter, thông báo đã gửi hiện ngay không chờ GET nền; không gọi GET /api/friends. | E2E: giữ GET /api/friends/requests ở trạng thái chờ, nhập email rồi nhấn Enter; kiểm role=status hiện, ô nhập toBeFocused và rỗng. Thả GET ra, mở tab Lời mời thấy lời mời vừa gửi; log không có GET /api/friends. |
| AC-06 | Phản hồi GET cũ về muộn không làm bạn vừa xoá hoặc lời mời vừa xử lý hiện lại. | Unit test friend-lists: withoutFriends và withoutRequests lọc đúng id ở friends, received, sent và không mutate đầu vào. E2E: xoá một bạn khi GET /api/friends (do vừa chấp nhận) còn chờ và phản hồi vẫn chứa bạn đó; thả ra, bạn đó không hiện lại. |
| AC-07 | Thao tác bị server trả lỗi thì danh sách và số đếm giữ nguyên; gửi lời mời lỗi vẫn hiện thông báo lỗi và giữ email đã nhập. | E2E: mock DELETE và POST trả success false, kiểm danh sách, nhãn tab, role=alert và giá trị ô email. |

## Vấn đề

Chấp nhận, từ chối, huỷ lời mời, xoá bạn hay gửi lời mời đều gọi loadData(). Hàm này bật loading và tải lại cả danh sách bạn lẫn danh sách lời mời, dù từ chối hoặc gửi lời mời không làm đổi danh sách bạn. Khi loading bật, toàn bộ nội dung tab bị gỡ và thay bằng LoadingScreen. Vì vậy, gửi lời mời xong thì ô nhập email biến mất rồi hiện lại và mất con trỏ; chấp nhận nhiều lời mời liên tiếp thì danh sách nháy sau mỗi lần bấm.

## Cách làm

Làm sau phiếu 19609d90 (cùng sửa friends/page.tsx): giữ nguyên các thay đổi i18n/last-active của phiếu đó, chỉ sửa luồng dữ liệu. Không đổi API, không thêm khoá i18n, không thêm dependency, không thêm comment.

1. Viết docs/plans/20261225-ban-be-khong-tai-lai-toan-trang.md theo docs/plans/_template.md, đánh dấu approved. Commit `test:` trước, commit code sau và không sửa file test trong commit code.

2. Tạo apps/web/src/lib/friend-lists.ts gồm hàm thuần, import type Friend/FriendRequest từ '@/lib/api/friends':
- `interface RequestLists { received: FriendRequest[]; sent: FriendRequest[] }`
- `withoutFriends(friends, goneIds: ReadonlySet<string>)`: lọc theo friendshipId.
- `withoutRequests(lists, goneIds: ReadonlySet<string>)`: lọc cả received và sent.
Không mutate đầu vào.

3. Sửa page.tsx:
- Tách loadData thành `refreshFriends()` (chỉ GET /api/friends) và `refreshRequests()` (chỉ GET /api/friends/requests). Hai hàm này không đụng tới `loading`. useEffect lần đầu chạy Promise.all cả hai rồi setLoading(false) trong finally. `loading` khởi tạo true và không bao giờ bật lại.
- Mỗi hàm refresh có bộ đếm useRef riêng: tăng khi gọi, chỉ ghi state nếu phản hồi thuộc lượt gọi mới nhất. Phản hồi thất bại thì giữ danh sách đang có.
- Hai useRef<Set<string>>: `removedFriendIds` và `handledRequestIds`. Thao tác thành công thì thêm friendshipId vào set tương ứng, và mọi phản hồi GET phải qua withoutFriends/withoutRequests trước khi set state. Nhờ vậy GET đang bay không làm mục vừa xoá hiện lại. Accept chỉ thêm vào handledRequestIds, không thêm vào removedFriendIds.
- handleAccept thành công: bỏ lời mời khỏi state ngay bằng functional setState, rồi refreshFriends() ở nền (FriendRequest không có bestWpm/totalGames nên cần GET này). Không gọi refreshRequests.
- handleReject (dùng cho cả từ chối và huỷ) thành công: chỉ bỏ khỏi state requests, không GET gì.
- handleRemoveFriend thành công: chỉ bỏ khỏi state friends, không GET gì; giữ confirm.
- handleSearch thành công: setSearchStatus

## Cách kiểm thử

Trong typing-adventure/: `pnpm --filter @typing-adventure/web exec vitest run friend-lists`, `pnpm test`, `pnpm typecheck`, `pnpm lint`.
E2E: nạp ../.wt-env để có PORT, đặt AUTH_SECRET trong env (giá trị thử bất kỳ, đủ dài), rồi `pnpm --filter @typing-adventure/web test:e2e friends-actions`.
Kiểm tay: đăng nhập, mở /friends với tab Network, chấp nhận vài lời mời liên tiếp, từ chối, huỷ, xoá và gửi lời mời; trang không nháy và chỉ có các request nêu trong tiêu chí.

## Rủi ro

- Trùng file với phiếu 19609d90 nên phải làm sau, không được đưa lại chữ ghi cứng hay formatLastActive cũ.
- Nếu GET /api/friends sau khi chấp nhận bị lỗi, bạn mới và số đếm chỉ đúng khi tải lại trang; chấp nhận được vì hiện tại cũng vậy.
- Trang không còn đồng bộ thay đổi từ người khác sau mỗi thao tác từ chối, huỷ, xoá; muốn thấy lời mời mới thì tải lại trang.
- E2E phụ thuộc cookie phiên tự ký: tên cookie, salt và AUTH_SECRET phải khớp với server, nếu không sẽ bị chuyển sang /login.
