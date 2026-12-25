# Văn bản tự nhập và luyện phím yếu bị gắn nhãn classic nên lọt vào bảng xếp hạng và kỷ lục

## File thay đổi

- `docs/plans/20261225-tach-van-tu-nhap-khoi-classic.md`
- `typing-adventure/packages/game-engine/src/types.ts`
- `typing-adventure/packages/game-engine/src/engine.ts`
- `typing-adventure/packages/game-engine/src/weak-practice.ts`
- `typing-adventure/packages/game-engine/src/campaign.ts`
- `typing-adventure/packages/game-engine/src/daily.ts`
- `typing-adventure/packages/game-engine/src/session-mode.ts`
- `typing-adventure/packages/game-engine/src/ghost.ts`
- `typing-adventure/packages/game-engine/src/index.ts`
- `typing-adventure/packages/game-engine/src/__tests__/session-mode.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/ghost.test.ts`
- `typing-adventure/packages/game-engine/src/__tests__/daily.test.ts`
- `typing-adventure/apps/web/src/stores/records-store.ts`
- `typing-adventure/apps/web/src/lib/record-finished-game.ts`
- `typing-adventure/apps/web/src/lib/records-sync.ts`
- `typing-adventure/apps/web/src/lib/session-history.ts`
- `typing-adventure/apps/web/src/lib/api/sessions.ts`
- `typing-adventure/apps/web/src/lib/__tests__/record-finished-game.test.ts`
- `typing-adventure/apps/web/src/lib/__tests__/records-sync.test.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/game/CelebrationModal.tsx`
- `typing-adventure/apps/web/src/components/game/__tests__/CelebrationModal.test.tsx`
- `typing-adventure/apps/web/src/app/api/sessions/route.ts`
- `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-practice.test.ts`
- `typing-adventure/apps/web/src/app/api/__tests__/practice-sessions.int.test.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | createStateFromCustomText trả state có practice = 'custom', createWeakPracticeState có practice = 'weak', cả hai vẫn có gameMode = 'classic'. createInitialState và createCampaignState không có practice. sessionModeOf đổi đúng thành 'custom', 'weakPractice' hoặc gameMode gốc. | Vitest engine session-mode.test.ts kiểm từng hàm tạo state và sessionModeOf cho cả 4 gameMode thường; weak-practice.test.ts và campaign.test.ts cũ vẫn xanh. |
| AC-02 | POST /api/sessions nhận gameMode 'custom' và 'weakPractice', trả 200 và lưu đúng giá trị đó vào GameSession; gameMode lạ vẫn bị trả 400. GameEngine gửi gameMode lấy từ sessionModeOf(gameState). | sessions-practice.test.ts (mock prisma) kiểm dữ liệu truyền vào gameSession.create và ca 400; practice-sessions.int.test.ts đọc lại bản ghi trong DB; kiểm mã nguồn GameEngine.tsx có gọi saveSession với sessionModeOf(gameState). |
| AC-03 | Phiên 'custom' và 'weakPractice' có điểm cao nhất không xuất hiện ở GET /api/leaderboard và /api/leaderboard/friends với mode=classic cùng mức. Phiên classic thấp điểm hơn của cùng người vẫn xuất hiện. | practice-sessions.int.test.ts: gửi phiên qua POST, sau đó gọi GET của cả hai route và so điểm trả về. |
| AC-04 | Ván tự nhập và luyện phím yếu không đổi bestWpm, bestAccuracy, bestScore ở client và server, kể cả khi người chơi chưa có kỷ lục (vẫn là 0). Ván classic thường vẫn cập nhật kỷ lục như cũ. | record-finished-game.test.ts gọi recordFinishedGame với isPractice true và false; sessions-practice.test.ts kiểm cả nhánh update và create của userRecord.upsert. |
| AC-05 | Các ván này vẫn vào lịch sử, tăng totalGames, totalWords và chuỗi ngày chơi, và mistakeMap của chúng vẫn được cộng vào bản đồ phím sai. | record-finished-game.test.ts kiểm history, totalGames, dayStreak; practice-sessions.int.test.ts kiểm GET /api/sessions có phiên đó, UserRecord tăng đúng, và sumMistakesByKey tăng đúng số lỗi vừa gửi. |
| AC-06 | Bóng ma nguồn 'last' và 'average' bỏ qua ván luyện, cả với lịch sử tại máy lẫn lịch sử nạp từ server. Màn kết quả của ván luyện không hiện dòng kỷ lục mới hay suýt kỷ lục. | ghost.test.ts với lịch sử xen ván practice; records-sync.test.ts (hoặc test tương đương tại nơi chứa mapping) kiểm phiên 'custom' và 'weakPractice' thành practice: true; CelebrationModal.test.tsx render với practice 'custom' và 'weak'. |
| AC-07 | replayDailyRun cho cùng wpm, accuracy, score, stars, mistakeMap như trước với cùng đề và cùng chuỗi phím. | daily.test.ts: các ca DC-03 cũ vẫn xanh, thêm một ca so với giá trị số cố định tính từ code trước khi sửa. |

## Vấn đề

createStateFromCustomText luôn đặt gameMode = 'classic', và createWeakPracticeState dùng lại state đó. Khi xong ván, GameEngine gửi gameMode này lên /api/sessions, còn leaderboard-query chỉ lọc theo gameMode và level. Người chơi có thể nhập một đoạn rất dễ hoặc rất dài (điểm tăng theo số ký tự và combo) rồi đứng đầu bảng classic ở mức khó. Kỷ lục WPM cá nhân, vốn cũng là nguồn cho bóng ma, bị trộn tương tự. Nhãn classic đang mang hai nghĩa: đề chuẩn theo mức và bài luyện tự do.

## Cách làm

Ý chính: GameState.gameMode vẫn là 'classic' (luật chơi, menu, khoá mode, test cũ không đổi). Thêm dấu hiệu `practice` vào state. Khi gửi server thì đổi thành giá trị gameMode riêng 'custom' hoặc 'weakPractice'. Cột GameSession.gameMode là String nên KHÔNG cần migration và KHÔNG sửa schema.prisma. leaderboard-query lọc gameMode = 'classic' nên tự loại các ván này; không cần sửa leaderboard-query.ts, và giữ enum `mode` của hai route leaderboard như cũ để không ai hỏi được bảng 'custom'.

0. Viết docs/plans/20261225-tach-van-tu-nhap-khoi-classic.md theo _template.md, đánh dấu approved. Commit `test:` trước `feat:`; commit `feat:` không sửa file test. Không thêm comment vào code.

1. game-engine
- types.ts: thêm `PracticeKind = 'custom' | 'weak'`, `SessionMode = GameMode | 'custom' | 'weakPractice'`; `GameState.practice?: PracticeKind`; `HistoryEntry.practice?: boolean`. Không thêm giá trị vào GameMode.
- engine.ts: tách thân createStateFromCustomText hiện tại thành `createStateFromText(text, level)` (không có dấu hiệu). createStateFromCustomText trả `{ ...createStateFromText(text, level), practice: 'custom' }`.
- weak-practice.ts: dựng từ createStateFromText('', level), thêm `practice: 'weak'`.
- campaign.ts và daily.ts: đổi sang createStateFromText để bản đồ phiêu lưu và thử thách ngày không mang dấu hiệu. Công thức chấm giữ nguyên.
- File mới session-mode.ts, hàm thuần: `SESSION_MODES` (6 giá trị, `as const satisfies readonly SessionMode[]`), `sessionModeOf(state: Pick<GameState,'gameMode'|'practice'>): SessionMode` (custom → 'custom', weak → 'weakPractice', còn lại → gameMode), `isPracticeSession(mode: string): boolean`.
- ghost.ts: nhánh 'last' và 'average' của resolveGhostWpm bỏ entry có practice === true TRƯỚC khi cắt cửa sổ.
- index.ts: export các type và hàm mới.

2. Client
- records-store.ts: updateRecords nhận thêm tham số cuối `isPractice = false`. Khi true: ba cờ isNewBest* đều false, giữ nguyên bestWpm/bestAccuracy/bestScore, nhưng vẫn tăng totalGames, to

## Cách kiểm thử

Chạy trong typing-adventure/:
1. pnpm --filter @typing-adventure/db db:generate
2. pnpm test
3. pnpm typecheck && pnpm lint
4. pnpm --filter @typing-adventure/web test:integration (cần Postgres và schema wt_<slug> của worktree)
5. pnpm build, vì có đổi type public của game-engine.
Kiểm tay: đăng nhập, nhập đoạn "aaaa aaaa aaaa" ở mức khó rồi gõ xong. Màn kết quả không báo kỷ lục mới, lịch sử có thêm ván, bảng xếp hạng classic mức khó không có điểm này. Bấm "Luyện chữ yếu" sau một ván có lỗi và kiểm tương tự. Bấm "Chơi lại" rồi gõ xong: ván này là classic thường và được tính kỷ lục.

## Rủi ro

- Phiên và kỷ lục cũ đã lẫn không phân biệt được nên không dọn; chỉ đúng từ lúc triển khai. Ghi rõ trong PR.
- Server tin gameMode do client gửi: client bị sửa hoặc tab còn mở bản cũ vẫn có thể gửi 'classic'. Chống gian lận là việc khác.
- Huy hiệu tốc độ (wpm_20 đến wpm_100) dựa trên bestWpm nên ván luyện không còn mở được. Huy hiệu dựa trên lịch sử (perfect, combo_50, cps_5, three_star_all) vẫn tính ván luyện như trước.
- Ván classic dùng gói từ tự chọn vẫn lên bảng xếp hạng; ngoài phạm vi phiếu này.
- Trùng file với nhiều phiếu đang chạy: 6e192684 (route sessions, mapping lịch sử, GameEngine) nên làm sau phiếu đó. 7a74aec6, d1bcddb9, 3af7c674 cùng sửa engine.ts; 2712f854, 84760bba, c300e66a cùng sửa useGameEngine.ts và GameEngine.tsx. Giữ diff nhỏ ở các file này và đọc lại code mới nhất trước khi sửa.
- Nếu session-history.ts cắt mất cột gameMode, lịch sử nạp từ server sẽ mất dấu hiệu practice và bóng ma sai mà không báo lỗi; test mapping phải bắt được ca này.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/app/api/sessions/__tests__/sessions-history.test.ts`, `typing-adventure/packages/game-engine/src/__tests__/engine-setup.test.ts`
