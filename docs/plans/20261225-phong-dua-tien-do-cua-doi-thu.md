# Phòng đua: tiến độ của đối thủ làm render lại cả đoạn văn và bàn phím ảo của bé

## File thay đổi

- `docs/plans/20261225-phong-dua-khong-render-lai-vung-go.md`
- `typing-adventure/apps/web/src/lib/multiplayer/player-updates.ts`
- `typing-adventure/apps/web/src/lib/multiplayer/__tests__/player-updates.test.ts`
- `typing-adventure/apps/web/src/components/multiplayer/MultiplayerProvider.tsx`
- `typing-adventure/apps/web/src/components/multiplayer/RaceTypingArea.tsx`
- `typing-adventure/apps/web/src/components/multiplayer/__tests__/RaceTypingArea.test.tsx`
- `typing-adventure/apps/web/src/components/multiplayer/__tests__/RaceTrack.test.tsx`
- `typing-adventure/apps/web/src/app/(multiplayer)/race/[roomId]/page.tsx`
- `typing-adventure/apps/web/e2e/race-render.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi bé không gõ và chỉ có tiến độ của đối thủ thay đổi, WordDisplay và Keyboard không render lại lần nào. | e2e/race-render.spec.ts: vào đua, chờ hiệu ứng phím tắt hẳn, đặt lại bộ đếm, đối thủ gửi ít nhất 5 progress có số liệu khác nhau. Bộ đếm WordDisplay và Keyboard bằng 0, RaceTrack lớn hơn 0. Đối chứng: gõ một phím thì bộ đếm WordDisplay và Keyboard tăng. |
| AC-02 | Nhận progress_update có currentIndex, wpm và accuracy không đổi, hoặc của người không có trong phòng, thì state giữ nguyên tham chiếu. | player-updates.test.ts: applyProgressUpdate trả về đúng mảng đầu vào (toBe) trong cả hai trường hợp. Đọc MultiplayerProvider.tsx xác nhận handler trả lại s khi mảng không đổi. |
| AC-03 | Khi một trong ba số liệu đổi, chỉ người chơi đó được cập nhật; người khác giữ nguyên tham chiếu và mảng đầu vào không bị sửa. | player-updates.test.ts: đổi lần lượt currentIndex, wpm, accuracy; kiểm giá trị mới của người đó, toBe với người còn lại và mảng cũ không đổi. |
| AC-04 | Đường đua vẫn hiện đúng vị trí, WPM, trạng thái về đích và mất kết nối của mọi người chơi. | RaceTrack.test.tsx dùng renderToStaticMarkup: kiểm width và left theo phần trăm, WPM, class mp-track-finished và mp-track-dc. e2e/race-render.spec.ts: WPM và vị trí đối thủ trên trang đổi theo progress; ngắt socket đối thủ thì làn của họ có mp-track-dc. |
| AC-05 | Bé gõ đúng thì ký tự chuyển sang đúng và phím sáng chuyển sang ký tự kế; gõ sai thì phím hiện hiệu ứng sai; bấm phím ảo vẫn gõ được. | e2e/race-render.spec.ts: gõ đúng một ký tự, kiểm char--correct, char--active và key--highlight; gõ sai một ký tự, kiểm key--wrong; bấm phím ảo đúng, kiểm vị trí tiến thêm. RaceTypingArea.test.tsx: markup có WordDisplay, hidden-input và Keyboard với phím cần gõ được tô sáng. |
| AC-06 | Các test multiplayer hiện có, gồm anti-cheat, vẫn qua; typecheck và lint không có lỗi. | Trong typing-adventure/: pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer, rồi pnpm test, pnpm typecheck, pnpm lint (0 error). |

## Vấn đề

Mỗi người chơi gửi tiến độ 250ms một lần, kể cả khi đứng yên. socket-gateway phát lại từng tin cho cả phòng, nên phòng 4 người nhận khoảng 16 tin `progress_update` mỗi giây. Mỗi tin gọi setState trong MultiplayerProvider và tạo mảng players mới, dù số liệu không đổi. RacePage đọc cả context nên render lại toàn trang, gồm WordDisplay (một span cho mỗi ký tự) và Keyboard (toàn bộ phím); cả hai không bọc memo dù gameState của bé không đổi. Khác phiếu cũ về vòng gửi 250ms: phiếu đó chỉ dừng gửi khi về đích và bỏ lượt gửi trùng ở mỗi phím, không xử lý phía nhận.

## Cách làm

Đã xác nhận trong code: handler progress_update luôn tạo state và mảng players mới; RacePage đọc cả context nên kéo WordDisplay và Keyboard render lại. Chỉ sửa phía client, không đổi server, contract event, anti-cheat hay nhịp gửi 250ms (nhịp này cần giữ để WPM của người dừng gõ giảm dần).

0. Viết docs/plans/20261225-phong-dua-khong-render-lai-vung-go.md theo docs/plans/_template.md, trạng thái approved. Commit test: trước, feat/fix sau; commit code không sửa file test. Không thêm comment, không thêm dependency.

1. lib/multiplayer/player-updates.ts: thêm applyProgressUpdate(players, { userId, currentIndex, wpm, accuracy }). Không tìm thấy userId, hoặc cả ba số liệu bằng giá trị cũ, thì trả về CHÍNH mảng players. Có đổi thì trả mảng mới, chỉ người đó là object mới, người khác giữ tham chiếu.

2. MultiplayerProvider.tsx: handler progress_update dùng hàm trên trong setState: const players = applyProgressUpdate(s.players, update); return players === s.players ? s : { ...s, players }. Các handler khác giữ nguyên.

3. Tạo components/multiplayer/RaceTypingArea.tsx: export const RaceTypingArea = memo(function RaceTypingArea(...)), so sánh props mặc định. Props: gameState, lastKeyFlash, onKeyClick, inputRef (RefObject<HTMLInputElement | null>). Bên trong là đúng ba phần đang có trong page: WordDisplay, input.hidden-input (giữ nguyên mọi thuộc tính), Keyboard, theo đúng thứ tự, bọc bằng fragment để DOM không đổi.

4. race/[roomId]/page.tsx: thay khối trong {!finished && (...)} bằng RaceTypingArea, truyền gameState, lastKeyFlash, handleKeyClick và hiddenInputRef. Không tạo object hay hàm inline cho props này. handleKeyClick đã ổn định vì các callback của useSound, useSpeech, updateGameState, doFlash đều dùng useCallback; kiểm lại sau khi rebase. RaceTrack vẫn nhận state.players trực tiếp. Giữ nguyên các chuỗi i18n mà phiếu 106b5d55 đã đưa vào.

Không sửa WordDisplay.tsx và Keyboard.tsx: ranh giới memo ở RaceTypingArea đã chặn render từ cha, lại tránh xung đột với phiếu 224f7

## Cách kiểm thử

Trong typing-adventure/: chạy pnpm --filter @typing-adventure/web exec vitest run src/lib/multiplayer src/components/multiplayer, rồi pnpm test, pnpm typecheck, pnpm lint. Chạy e2e: nạp .wt-env để có PORT, bảo đảm tiến trình test có cùng AUTH_SECRET với server, rồi pnpm --filter @typing-adventure/web test:e2e race-render.spec.ts (Playwright tự bật dev:ws). Thử tay nếu có DB: hai trình duyệt, hai tài khoản, vào cùng phòng; một bên gõ, bên kia đứng yên. Bật Highlight updates trong React DevTools: ở bên đứng yên chỉ đường đua và phần đầu trang cập nhật, đoạn văn và bàn phím không nháy.

## Rủi ro

- page.tsx đang được phiếu 106b5d55 sửa (i18n), nên làm sau phiếu đó và giữ các chuỗi đã dịch.
- Memo mất tác dụng nếu sau này có prop không ổn định, ví dụ callback của useSpeech do phiếu khác sửa; test e2e đếm render sẽ bắt được.
- RacePage vẫn render lại khi có tiến độ mới, chỉ phần nặng (đoạn văn, bàn phím) được chặn. WPM của chính bé đổi mỗi 250ms cũng không còn kéo vùng gõ render lại.
- hiddenInputRef giờ gắn trong component con: effect gắn listener và focusInput của page phải vẫn thấy input khi vào RACING; e2e gõ thật kiểm điều này.
- Đếm render dựa vào nội bộ fiber của React và tên component ở bản dev, nên có thể phải sửa khi nâng React. Không chạy spec này với bản build production vì tên bị rút gọn.
- E2E cần AUTH_SECRET và socket thật. Nếu môi trường không chạy được, QC phải báo rõ tiêu chí đếm render chưa được kiểm, không coi là đạt.
