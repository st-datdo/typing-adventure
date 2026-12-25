# Trợ năng: đọc thành tiếng tên phím và ngón cần dùng theo ngôn ngữ đang chọn

## File thay đổi

- `docs/plans/20261225-doc-huong-dan-phim.md`
- `typing-adventure/apps/web/src/lib/audio/speech-engine.ts`
- `typing-adventure/apps/web/src/lib/audio/__tests__/voice-status.test.ts`
- `typing-adventure/apps/web/src/lib/read-guide.ts`
- `typing-adventure/apps/web/src/lib/__tests__/read-guide.test.ts`
- `typing-adventure/apps/web/src/hooks/useVoiceStatus.ts`
- `typing-adventure/apps/web/src/hooks/useReadGuide.ts`
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`
- `typing-adventure/apps/web/src/components/settings/ReadGuideField.tsx`
- `typing-adventure/apps/web/src/components/settings/__tests__/ReadGuideField.test.tsx`
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`
- `typing-adventure/apps/web/src/stores/settings-store.ts`
- `typing-adventure/apps/web/src/stores/__tests__/settings-read-guide.test.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-read-guide.test.ts`
- `typing-adventure/packages/i18n/src/vi.ts`
- `typing-adventure/packages/i18n/src/en.ts`
- `typing-adventure/apps/web/e2e/read-guide.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Nhóm "Trợ năng" trong Cài đặt có công tắc đọc hướng dẫn, mặc định tắt. Bật hoặc tắt nó không đổi cài đặt nào khác, và hướng dẫn vẫn đọc khi soundEnabled tắt. | ReadGuideField.test.tsx: render vi/en, checked true/false. settings-read-guide.test.ts: mặc định false, setReadGuide chỉ đổi readGuide. e2e read-guide.spec.ts: mở Cài đặt, thấy công tắc tắt trong nhóm Trợ năng; seed soundEnabled=false, readGuide=true thì vẫn có câu được đọc. |
| AC-02 | Câu hướng dẫn nêu đúng tên phím và ngón theo lang vi/en cho chữ cái, chữ số, phím cách, dấu câu, phím cần Shift, bàn phím số và lúc cần Backspace. Ký tự không có trên bàn phím thì trả null. | read-guide.test.ts: kiểm từng nhóm ở cả vi và en, gồm 'f', 'A', ' ', ';', '?', '5' ở main và numpad, needsBackspace, và ký tự lạ trả null. |
| AC-03 | Khi bật và có giọng, mỗi lần vị trí cần gõ thay đổi thì app đọc đúng một câu mới theo lang đang chọn, sau khi huỷ câu cũ. Gõ nhanh không để lại câu chờ. Gõ sai ở chế độ block không đọc lại. | e2e read-guide.spec.ts với speechSynthesis và SpeechSynthesisUtterance giả (addInitScript) ghi lại speak/cancel và mô phỏng hàng đợi: gõ nhanh cả một từ và phím cách, kiểm nội dung, lang, và hàng đợi không bao giờ quá 1 câu; gõ một phím sai thì số lần speak không tăng. |
| AC-04 | Khi hướng dẫn đang đọc được, chế độ âm thanh chữ cái và từ không phát thêm lời đọc. Khi tắt hướng dẫn hoặc máy thiếu giọng của lang đang chọn, hai chế độ đó hoạt động như trước. | e2e: soundMode=character và word với readGuide bật, chỉ thấy câu hướng dẫn; readGuide tắt thì thấy chữ cái/từ như cũ; readGuide bật, lang=vi, chỉ có giọng en thì vẫn đọc chữ cái. |
| AC-05 | Thiếu giọng của lang đang chọn hoặc không có speechSynthesis thì nhóm Trợ năng hiện thông báo dễ hiểu, không có lỗi và vẫn gõ bình thường. Khi giọng nạp xong (voiceschanged) thì thông báo tự mất. | voice-status.test.ts: ready/missing/unsupported, trường hợp lang=en mà chỉ có giọng tiếng khác phải là missing, subscribe và huỷ. ReadGuideField.test.tsx: nội dung hai thông báo vi/en. e2e: getVoices rỗng thì có thông báo, gõ vẫn tiến và không có pageerror; thêm giọng rồi phát voiceschanged thì thông báo mất. |
| AC-06 | Tắt công tắc, mở bảng hoặc menu, xong ván, hoặc rời màn gõ thì lời đọc dừng ngay và không có câu hướng dẫn mới. | e2e: khi một câu giả đang đọc, lần lượt mở Cài đặt, mở menu, gõ xong ván và chuyển trang trong app (link client-side); mỗi lần cancel được gọi, hàng đợi rỗng và không có speak mới. Tắt công tắc rồi đóng Cài đặt, gõ tiếp thì không có câu hướng dẫn. |
| AC-07 | readGuide còn nguyên sau khi khách tải lại trang. Khi đăng nhập, thay đổi được gửi lên API settings và nạp lại đúng. API nhận true/false, trả 400 và không ghi DB với giá trị không phải boolean. | e2e: bật, tải lại trang, công tắc vẫn bật. settings-read-guide.test.ts (store): mock updateSettings, đăng nhập thì được gửi readGuide, chưa đăng nhập thì không; loadFromServer nhận true/false và bỏ qua giá trị sai kiểu. settings-read-guide.test.ts (route): true/false trả 200; "true", 1, null trả 400 và update không được gọi. |

## Vấn đề

useSpeech chỉ đọc chữ cái hoặc từ bằng giọng tiếng Anh, không nói dùng ngón nào. Khi máy thiếu giọng Việt, SpeechEngine lặng lẽ bỏ qua câu tiếng Việt nên bé và phụ huynh không biết vì sao không có tiếng.

## Cách làm

Làm trên code đã có nhóm "Trợ năng" (AccessibilityFields.tsx từ phiếu phông dễ đọc và tương phản cao). Nếu lúc bắt đầu file này chưa có thì tạo nhóm tối thiểu và gắn vào SettingsPanel; nếu đã có thì không sửa SettingsPanel. Không thêm dependency, không viết comment. Viết và duyệt plan docs/plans/20261225-doc-huong-dan-phim.md trước. Commit `test:` trước `feat:`, commit `feat:` không sửa test.

1. Cài đặt `readGuide: boolean`
- settings-store.ts: thêm state, DEFAULTS = false và `setReadGuide` theo mẫu setFingerGuide (gọi hàm đồng bộ hiện có khi _isLoggedIn). loadFromServer chỉ nhận khi `typeof s.readGuide === 'boolean'`. Không tăng version persist.
- settings/route.ts: `readGuide: z.boolean().optional()`.

2. speech-engine.ts
- Thêm type `VoiceStatus = 'ready' | 'missing' | 'unsupported'`.
- `getVoiceStatus(lang)`: không có window.speechSynthesis hoặc SpeechSynthesisUtterance thì trả 'unsupported'. Ngược lại gọi getVoices() tại thời điểm hỏi và tìm giọng có lang bắt đầu bằng 'vi' / 'en'. KHÔNG dùng hasVoice('en'), vì hàm đó lấy tạm voices[0] nên báo có giọng Anh sai.
- `subscribeVoices(cb)`: nghe voiceschanged, trả hàm huỷ, an toàn khi thiếu API hoặc thiếu addEventListener.
- Giữ nguyên hành vi speakLetter, speakWord, speakSequence, speakAsync vì mini game đang dùng.

3. Hook mới useVoiceStatus.ts: useSyncExternalStore(subscribeVoices, () => getVoiceStatus(lang), () => 'ready').

4. Hàm thuần mới lib/read-guide.ts
- `readGuideText({ expected, needsBackspace, keypad, lang }): string | null`, dùng getKeyGuide của game-engine, không chép bảng ngón tay.
- Đọc phím vật lý (`guide.key`) và ngón. Có shiftKey thì thêm câu giữ Shift bằng ngón út tay tương ứng. zone 'numpad' thì nói rõ là bàn phím số.
- Phím cách đọc là "phím cách" / "space bar". needsBackspace thì đọc phím xoá với ngón út phải.
- Dấu câu phải có tên đọc được: ` - = [ ] \ ; ' , . / và * + của bàn phím số. Chữ cái và chữ số đọc trực tiếp.
- expected null hoặc getKeyGuide trả null thì trả null.
- Mọi chữ lấy từ 

## Cách kiểm thử

Chạy trong typing-adventure/:
1. `pnpm --filter @typing-adventure/web exec vitest run read-guide ReadGuideField voice-status`
2. `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi)
3. Nạp ../.wt-env để có PORT rồi chạy `pnpm --filter @typing-adventure/web test:e2e read-guide.spec.ts`. Bài e2e dùng speechSynthesis giả nên không cần giọng thật; seed ageGroup='big', postureSeen=true để vào thẳng màn gõ.
Nghe thử nếu có máy phù hợp: Cài đặt > Trợ năng > bật đọc hướng dẫn, đóng bảng, gõ vài phím ở tiếng Việt và tiếng Anh.

## Rủi ro

- Nhiều phiếu đang chạy cùng sửa GameEngine.tsx, useGameEngine.ts, useSpeech.ts, settings-store.ts và i18n, nên dễ xung đột khi gộp. `after` chỉ ghi được phiếu tương phản cao; cần lấy code mới nhất trước khi làm.
- Trình duyệt có thể chặn đọc khi người dùng chưa tương tác sau lúc tải trang, nên câu đầu tiên có thể im; các câu sau lần bấm đầu sẽ đọc. Chấp nhận giới hạn này.
- Chrome nạp giọng trễ nên thông báo thiếu giọng có thể hiện thoáng qua rồi tự mất.
- Gõ rất nhanh thì câu bị ngắt liên tục, bé có thể chỉ nghe đoạn đầu; đây là hành vi mong muốn để không dồn hàng đợi.
- Cách phát âm chữ cái đơn tuỳ giọng của hệ điều hành; test chỉ kiểm nội dung gửi đi, không kiểm chất lượng giọng.
- useSpeech tạo engine riêng cho mỗi nơi gọi nhưng dùng chung window.speechSynthesis, nên gọi cancel sai lúc sẽ cắt tiếng của chế độ khác.

## Lịch sử

- 25/12/2026: chấp nhận thêm `typing-adventure/apps/web/src/components/settings/ToggleField.tsx`
