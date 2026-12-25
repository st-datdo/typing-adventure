# Ba hàm chơi lại trùng nhau: bản có ngắt giọng đọc không được gọi, bản đang dùng thì không ngắt

## File thay đổi

- `docs/plans/20261225-gop-ham-choi-lai.md`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/hooks/__tests__/useGameEngine-play-again.test.tsx`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/stores/game-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-error-mode.test.ts`
- `typing-adventure/apps/web/src/stores/__tests__/game-store-play-again.test.ts`
- `typing-adventure/apps/web/e2e/play-again-speech.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Gọi hàm chơi lại của useGameEngine thì lệnh hủy giọng đọc chạy đúng một lần và chạy trước khi game-store chuyển sang ván mới. | Vitest useGameEngine-play-again.test.tsx: mock useSpeech với spy cancel, subscribe game-store, ghi thứ tự sự kiện; mong đợi 'cancel' đứng trước lần đổi gameState đầu tiên và cancel được gọi 1 lần. |
| AC-02 | Khi bật chế độ đọc từ, bấm nút chơi lại ở thanh trên giữa ván thì speechSynthesis.cancel được gọi và ván mới chưa có ký tự nào đã gõ. | Playwright play-again-speech.spec.ts: speechSynthesis giả ghi log, soundMode 'word', gõ xong một từ, xoá log, bấm nút có nhãn tipRestart; log có cancel, không có speak sau đó, và .char--correct có 0 phần tử. |
| AC-03 | Khi bật chế độ đọc từ, bấm chơi lại ở bảng kết quả thì speechSynthesis.cancel được gọi và bảng kết quả đóng lại. | Playwright cùng file: gõ hết bài, chờ .celebration-content, xoá log, bấm .celebration-actions .ui-btn--go; log có cancel và .celebration-content có 0 phần tử. |
| AC-04 | Chơi lại giữ đúng chế độ, cấp độ, bài học, thời lượng và gói từ đang chọn. | Vitest cùng file hook: mở lần lượt ván lesson với lessonIndex khác 0, ván timeAttack với thời lượng khác 60, và ván classic có customWords ở cấp độ khác easy (settings.level khớp); gọi chơi lại rồi so gameMode, level, lessonIndex, timeAttackDuration, và mọi từ của ván classic đều thuộc gói. |
| AC-05 | Màn chơi chính chỉ có một đường chơi lại: cả hai nút đi qua cùng một hàm của useGameEngine, GameEngine không tự gọi startGame để chơi lại, và không còn hàm chơi lại thừa trong game-store. | Đọc code GameEngine.tsx, useGameEngine.ts, game-store.ts; tìm 'resetGame' trong apps/web/src: không còn hàm nào mang luật chơi lại riêng hoặc không có nơi gọi ngoài test. |
| AC-06 | Mọi giá trị useGameEngine trả về đều được GameEngine dùng; focusInput không còn trong giá trị trả về của hook. | Vitest cùng file hook: giá trị trả về không có khoá focusInput; đối chiếu danh sách trả về với phần GameEngine lấy ra và dùng; pnpm typecheck qua. |

## Vấn đề

Việc bắt đầu lại ván được viết ở ba nơi: resetGame trong game-store, resetGame trong useGameEngine và handlePlayAgain trong GameEngine. GameEngine lấy resetGame từ hook ra nhưng không dùng; nút chơi lại gọi handlePlayAgain. Chỉ resetGame của hook có gọi cancelSpeech, nên khi bấm chơi lại không có lệnh nào ngắt giọng đang đọc từ của ván cũ. focusInput mà hook trả về cũng không được dùng vì GameEngine tự viết hàm cùng tên.

## Cách làm

Làm sau phiếu a35f69ad (chơi lại đúng bài). Phiếu đó sửa cùng game-store, useGameEngine và GameEngine, nên phải đọc lại code mới nhất trước khi sửa và giữ nguyên hành vi "chơi lại đúng nguồn bài" của nó.

1. Viết docs/plans/20261225-gop-ham-choi-lai.md theo _template.md, trạng thái approved.

2. Trong useGameEngine, thay `resetGame` bằng một hàm duy nhất `playAgain` (nếu a35f69ad đã đặt tên khác thì dùng tên đó).
- Hàm gọi `cancelSpeech()` trước, rồi mới mở ván mới qua game-store.
- Đọc trạng thái tươi bằng `useGameStore.getState()` và `useSettingsStore.getState()`, không dùng closure cũ.
- Nếu store sau a35f69ad đã có action chơi lại thì hook chỉ gọi cancelSpeech rồi gọi action đó, không chép lại luật.
- Nếu store chưa có action đó: gọi `startGame(gameState.gameMode, settings.level, settings.wordCount, gameState.lessonIndex, gameState.timeAttackDuration, customWords)`, với customWords lấy từ store.
- Giữ nguyên nguồn cấp độ và số từ như handlePlayAgain hiện tại (settings.level, settings.wordCount).

3. GameEngine.
- `handlePlayAgain` chỉ còn `playAgain(); focusInput()`, dùng cho cả nút chơi lại ở TopBar lẫn onPlayAgain của CelebrationModal.
- Bỏ biến `resetGame` không dùng.
- Giữ `focusInput` của GameEngine vì có kiểm tra `panel`; xoá `focusInput` khỏi useGameEngine.
- hook vẫn trả về hiddenInputRef vì đang được dùng.

4. game-store: xoá `resetGame` cũ (dựng lại ván từ wordBoundaries) khỏi interface và phần cài đặt nếu a35f69ad chưa xoá. Trước khi xoá, tìm mọi nơi gọi. Nếu nó đã được a35f69ad biến thành action chơi lại duy nhất thì giữ lại và cho hook gọi nó. Test EM-07 đang gọi store().resetGame(): chuyển sang hàm chơi lại còn lại hoặc startGame, vẫn phải kiểm errorMode được giữ ở ván mới.

5. Test hook, môi trường node, không thêm jsdom: mock `@/hooks/useSpeech` và `@/hooks/useSound`, render một component thử bằng `renderToStaticMarkup` để lấy giá trị trả về của useGameEngine, rồi gọi playAgain. Ghi thứ tự bằng spy cancel và `useGameStore.subscribe`.

6. E2E: dùn

## Cách kiểm thử

Trong typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run useGameEngine-play-again game-store`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, rồi `pnpm --filter @typing-adventure/web test:e2e play-again-speech kr-result` và spec chơi lại của phiếu a35f69ad (play-again-source). Thử tay: bật chế độ đọc từ, gõ xong một từ dài rồi bấm ngay nút chơi lại, giọng đọc phải dừng.

## Rủi ro

- Trùng file với nhiều phiếu đang chạy, nặng nhất là a35f69ad; ngoài ra c300e66a, 74b692bd, 5c7a5758, 84760bba, 4193c2de cũng sửa useGameEngine. Phải dựa trên code mới nhất và không làm mất phần nguồn bài, lưu ván một lần hay đọc hướng dẫn phím.
- Nếu c300e66a đã thêm đọc hướng dẫn phím, ván mới có thể đọc phím đầu tiên sau cancel; đó là hành vi đúng, nên lệnh hủy phải đứng trước việc mở ván. E2E để tắt tính năng đó.
- speakWord tự gọi cancel, nên e2e phải xoá log trước khi bấm, nếu không test sẽ qua giả.
- renderToStaticMarkup đọc trạng thái khởi tạo của zustand, nên hàm chơi lại phải đọc bằng getState() thì test mới phản ánh đúng.
- Ngoài phạm vi: đổi chế độ, đổi cấp độ, luyện phím yếu và văn bản tự nhập vẫn chưa hủy giọng đọc.
