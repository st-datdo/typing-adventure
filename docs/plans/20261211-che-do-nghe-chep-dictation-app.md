# Plan: Trò Nghe-chép (dictation) trong Góc trò chơi

Trạng thái: draft
Lesson/PR: Hub task 41c01e46 (đề xuất "Tìm hiểu thị trường")

## Mục tiêu
- Bối cảnh: chế độ âm thanh "Đọc từ" hiện có vẫn để chữ trên màn hình, nên trẻ chỉ nhìn rồi chép. Ta thêm trò Nghe-chép vào `/games`: app đọc từ, chữ bị ẩn, chỉ hiện các ô trống bằng số ký tự. Trẻ gõ (được xoá bằng Backspace), Enter để nộp, Space hoặc nút 🔊 để nghe lại (tối đa 3 lần mỗi từ), nút 💡 để hiện chữ cái đầu (bị trừ điểm). Mỗi từ được chấm nguyên từ. Sau mỗi từ hiện ✅ hoặc ❌ kèm đáp án. Màn kết quả có số sao, điểm, % ký tự đúng và danh sách từ sai: chữ trẻ đã gõ đặt cạnh đáp án đúng.
- Phụ huynh bấm "Danh sách từ của con" để mở lại `CustomTextModal` có sẵn và dán từ chính tả của tuần (tối đa 30 từ a-z). Nếu không nhập danh sách, trò lấy 8 từ ngẫu nhiên trong `KID_PICTURE_WORDS` (đã có clip giọng đọc).
- Chọn khác đề xuất, có chủ ý: làm thành mini-game riêng (giống `PictureGame`) chứ **không** thêm `GameMode 'dictation'` vào màn gõ chính. Lý do: `processKeypress` chấm từng phím ngay khi gõ và không có Backspace, nên trẻ sẽ đoán được chính tả qua phím đỏ. Thêm GameMode còn kéo theo `z.enum` của API sessions/leaderboard, DB và bảng xếp hạng. Dạng mini-game không phải đổi API/DB.
- Kết quả là danh sách từ người dùng nhìn thấy được, cụ thể ở mục Requirements.

## Requirements
| ID | EARS | Test |
|---|---|---|
| DC-01 | WHEN `parseDictationWords(text)` nhận văn bản THE SYSTEM SHALL tách theo khoảng trắng/xuống dòng/`,`/`;`, lowercase, bỏ dấu câu ở hai đầu, bỏ token còn ký tự ngoài `a-z` hoặc dài hơn 20, bỏ trùng, giữ thứ tự và tối đa `DICTATION_MAX_WORDS` (30) (`"Cat, dog\nCAT  sun! cá x2y"` → `['cat','dog','sun']`) | `typing-adventure/packages/game-engine/src/__tests__/dictation.test.ts` |
| DC-02 | WHILE đang chép một từ THE SYSTEM SHALL để `getDictationSlots` trả đúng `word.length` ô, ô đã gõ là ký tự trẻ gõ, ô còn lại `null` (không bao giờ lộ chữ của đáp án); `dictationType` nhận `a-z` (cả hoa → thường), bỏ qua ký tự khác và ký tự vượt `word.length`; `dictationBackspace` xoá ký tự cuối | `dictation.test.ts` |
| DC-03 | WHEN gọi `dictationReplay` THE SYSTEM SHALL trả `allowed: true` và giảm `replaysLeft` từ `DICTATION_REPLAYS` (3) xuống; khi `replaysLeft` = 0 trả `allowed: false` với state không đổi; sang từ mới `replaysLeft` về 3 | `dictation.test.ts` |
| DC-04 | WHEN gọi `dictationHint` THE SYSTEM SHALL đặt `typed` = chữ cái đầu của từ, `hinted = true`; gọi lần hai không đổi; Backspace không xoá được chữ gợi ý; từ đúng có gợi ý được `DICTATION_HINT_POINTS` (5) thay vì `DICTATION_WORD_POINTS` (10) | `dictation.test.ts` |
| DC-05 | WHEN `dictationSubmit` với `typed` khác rỗng THE SYSTEM SHALL ghi `{ word, typed, correct: typed === word, hinted }` vào `answers`, chuyển sang từ kế (`typed = ''`, `hinted = false`), và đặt `finished = true` sau từ cuối; `typed` rỗng thì trả `answer: null`, state không đổi | `dictation.test.ts` |
| DC-06 | WHEN ván kết thúc THE SYSTEM SHALL để `getDictationResult` trả `correct`, `total`, `score` (tổng điểm DC-04), `charAccuracy` = round(100 × số ký tự đúng vị trí / tổng ký tự đáp án), `stars = pictureStars(correct, total)`, `mistakes` = các answer sai theo thứ tự; và `normalizeChildProgress` giữ `games.best.dictation` / `games.plays.dictation` | `dictation.test.ts` |
| DC-07 | WHEN màn kết quả Nghe-chép render `DictationReview` với danh sách sai THE SYSTEM SHALL hiện mỗi từ sai một dòng gồm chữ trẻ đã gõ và đáp án đúng; danh sách rỗng thì hiện câu `gameDictationAllCorrect` | `typing-adventure/apps/web/src/components/games/__tests__/dictation-ui.test.tsx` |

## Ngoài phạm vi
- Không thêm `GameMode 'dictation'` vào màn gõ chính, không đổi `z.enum` ở `api/sessions` hay `api/leaderboard`, DB hay bảng xếp hạng. Kết quả chỉ lưu sao/lượt chơi trong `games-store` và đồng bộ qua child-progress như các mini-game khác.
- Không làm nghe-chép tiếng Việt. Engine và bàn phím chỉ có `a-z`, chưa gõ được dấu Telex/VNI, và `CustomTextModal` cũng đã cắt dấu. Vì vậy giọng đọc luôn là `en` và không cần kiểm giọng vi-VN. Câu hướng dẫn vẫn theo ngôn ngữ giao diện VI/EN.
- Không đọc cả câu (chỉ đọc từng từ). Không lưu danh sách từ qua lần tải trang, không tự điều chỉnh độ khó, không có chế độ chấm từng phím ngay khi gõ. Thay vào đó màn kết quả có `charAccuracy`.
- Không dùng phím tắt cho gợi ý, gợi ý chỉ bấm bằng nút.

## Hành vi không đổi
- Balloon và Picture game, `pictureStars` giữ nguyên. Test hồi quy: `picture-game.test.ts`, `balloon-game.test.ts`.
- `normalizeChildProgress` vẫn bỏ id lạ (`chess`), merge vẫn lấy max. Test hồi quy: `child-progress.test.ts` (không sửa).
- GamesHub vẫn dùng ảnh minh hoạ tĩnh, không dùng emoji, và vẫn có badge "Mới!". Test hồi quy: `components/games/__tests__/games-ui.test.tsx` (không sửa).
- `GameMode`, `processKeypress` và `CustomTextModal` không đổi. Test hồi quy: toàn bộ test engine và web.

## File thay đổi
- `typing-adventure/packages/game-engine/src/__tests__/dictation.test.ts`: (test, thêm) DC-01..DC-06.
- `typing-adventure/apps/web/src/components/games/__tests__/dictation-ui.test.tsx`: (test, thêm) DC-07.
- `typing-adventure/packages/game-engine/src/dictation.ts`: (thêm) hằng số, `DictationState`/`DictationAnswer`/`DictationResult` và các pure function bên dưới, random truyền vào qua `rng`.
- `typing-adventure/packages/game-engine/src/types.ts`: (sửa) `MiniGameId` thêm `'dictation'`.
- `typing-adventure/packages/game-engine/src/child-progress.ts`: (sửa) `MINI_GAMES` thêm `'dictation'`.
- `typing-adventure/apps/web/src/app/api/users/me/progress/route.ts`: (sửa) schema `gameMap` của PUT nhận thêm khoá `dictation`, để sao và lượt Nghe-chép không bị zod bỏ khi đồng bộ.
- `typing-adventure/packages/game-engine/src/index.ts`: (sửa) export dictation.
- `typing-adventure/apps/web/src/components/games/DictationGame.tsx`: (thêm) các phase intro/play/end, ô chữ, nút 🔊 Nghe lại (còn n), 💡 Gợi ý, ⌫ Xoá, ✅ Nộp. Phím: chữ cái qua `useLetterKeys`, Backspace/Enter/Space qua một listener keydown riêng. Có `BigKeyboard` để bấm bằng chuột/cảm ứng. Hiện cảnh báo khi trình duyệt không có `speechSynthesis`. Ghi sao bằng `useGamesStore.recordResult('dictation', stars)`.
- `typing-adventure/apps/web/src/components/games/DictationReview.tsx`: (thêm) danh sách từ sai (đã gõ → đáp án).
- `typing-adventure/apps/web/src/components/games/GamesHub.tsx`: (sửa) thêm thẻ và màn `dictation`.
- `typing-adventure/apps/web/public/illustrations/game-dictation.svg`: (thêm) ảnh thẻ trò chơi (SVG tĩnh, cùng phong cách với game-picture).
- `typing-adventure/apps/web/src/styles/little-world.css`: (sửa) style cho ô chữ ẩn, hàng nút, feedback và danh sách ôn.
- `typing-adventure/packages/i18n/src/vi.ts`: (sửa) key `gameDictation*`.
- `typing-adventure/packages/i18n/src/en.ts`: (sửa) cùng các key đó.

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`: `DICTATION_ROUND_SIZE` (8), `DICTATION_MAX_WORDS` (30), `DICTATION_REPLAYS` (3), `DICTATION_WORD_POINTS` (10), `DICTATION_HINT_POINTS` (5); type `DictationState`, `DictationAnswer`, `DictationResult`; hàm `parseDictationWords(text)`, `createDictation(rng, words?, size?)` (không truyền `words` thì lấy `KID_PICTURE_WORDS` trộn rồi cắt `size`, có `words` thì trộn toàn bộ danh sách), `getDictationWord`, `getDictationSlots`, `dictationType`, `dictationBackspace`, `dictationReplay`, `dictationHint`, `dictationSubmit`, `getDictationResult`.
- `MiniGameId` mở rộng thêm `'dictation'` nên child-progress đồng bộ thêm khoá `dictation`. Không thêm route, env hay dependency mới.
- i18n: `gameDictation`, `gameDictationDesc`, `gameDictationIntro`, `gameDictationList`, `gameDictationListCount`, `gameDictationListEmpty`, `gameDictationReplay`, `gameDictationHint`, `gameDictationErase`, `gameDictationSubmit`, `gameDictationKeys`, `gameDictationCorrect`, `gameDictationWrong`, `gameDictationResult`, `gameDictationAccuracy`, `gameDictationReview`, `gameDictationAllCorrect`, `gameDictationNoVoice` (thêm vào cả `vi.ts` và `en.ts`).

## Cách kiểm
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run dictation` phải đỏ vì không tìm thấy module `../dictation`. Đây là lỗi đúng lý do, vì module chưa tồn tại. `pnpm --filter @typing-adventure/web exec vitest run dictation-ui` đỏ vì chưa có `DictationReview`.
- Vai implementer: hai lệnh trên xanh; `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi) xanh.
- Thử tay: `pnpm dev` → `/games` → thẻ Nghe-chép. Kiểm các điểm sau:
  - nghe được từ, chữ bị ẩn;
  - Space nghe lại, hết 3 lần thì nút bị khoá;
  - 💡 hiện chữ cái đầu;
  - Enter nộp và thấy ✅/❌ kèm đáp án;
  - màn kết quả liệt kê từ sai;
  - dán danh sách `cat, dog, school` rồi chơi đúng 3 từ đó;
  - kiểm cả giao diện VI và EN.

## Lịch sử
- v1 2026-12-11 15:42: bản đầu. Đổi so với đề xuất: dùng mini-game `/games` thay cho `GameMode`, chỉ tiếng Anh, chấm theo cả từ và có thêm % ký tự đúng.
- v2 2026-12-11 16:39: review L7 vòng 2: PUT `/api/users/me/progress` dùng `z.object({ balloon, picture })` nên bỏ khoá `dictation`. Thêm `route.ts` vào File thay đổi để schema nhận `dictation`.
- 11/12/2026: duyệt
- 14/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/app/api/users/me/progress/route.ts`
