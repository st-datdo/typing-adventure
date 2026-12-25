# Nút tắt âm thanh không tắt giọng đọc chữ và từ ở màn gõ chính

## File thay đổi

- `docs/plans/20261225-tat-tieng-tat-giong-doc.md`
- `typing-adventure/apps/web/src/lib/audio/speech-gate.ts`
- `typing-adventure/apps/web/src/lib/audio/__tests__/speech-gate.test.ts`
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`
- `typing-adventure/apps/web/e2e/mute-speech.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Khi soundEnabled là false, gõ đúng ở soundMode character và word không gọi speechSynthesis.speak lần nào. | Vitest speech-gate.test.ts: isEnabled trả false, gọi speakLetter và speakWord, speak có 0 lần gọi. E2E mute-speech.spec.ts: seed soundEnabled false lần lượt với hai soundMode, gõ hết một từ, số lần speak bằng 0. |
| AC-02 | Khi soundEnabled là true, soundMode character đọc từng chữ gõ đúng và soundMode word đọc từ vừa gõ xong, như trước. | Vitest: isEnabled trả true, speak nhận utterance có đúng text. E2E: gõ một từ, danh sách text đã đọc là từng chữ (character) hoặc đúng một từ đó (word). |
| AC-03 | Bấm nút loa để tắt tiếng thì speechSynthesis.cancel được gọi ngay, không cần gõ thêm phím. | Vitest: sync() khi isEnabled là false gọi cancel, khi là true không gọi cancel. E2E: ghi số lần cancel trước khi bấm nút loa, sau khi bấm số đó tăng dù không gõ phím nào. |
| AC-04 | Tắt rồi bật tiếng lại giữa ván thì giọng đọc hoạt động lại theo soundMode đã chọn và giá trị soundMode không đổi. | E2E: soundMode character, gõ vài chữ, tắt, gõ tiếp (speak không tăng), bật, gõ tiếp (speak tăng); readSettings trả soundMode vẫn là character. |
| AC-05 | Tắt tiếng giữa ván thì tiếng hiệu ứng của phím đúng và phím sai cũng im từ phím kế tiếp; bật lại thì kêu lại. | E2E: đếm số lần OscillatorNode.start; sau khi tắt giữa ván, gõ một phím đúng và một phím sai thì số đếm không tăng; bật lại rồi gõ đúng thì tăng. |
| AC-06 | Hành vi của useLittleVoice không đổi. | Xem diff: useLittleVoice.ts và voice-engine.ts không bị phiếu này sửa, và speech-engine.ts không đổi; pnpm test, pnpm typecheck và pnpm lint qua, không có lỗi mới. |

## Vấn đề

`soundEnabled` chỉ được kiểm trong `useSound`. `useSpeech` không đọc cài đặt này, còn `useGameEngine` gọi `speakLetter` và `speakWord` chỉ dựa vào `soundMode`. Khi chế độ âm thanh là đọc chữ hoặc đọc từ, bấm nút loa để tắt thì tiếng hiệu ứng im nhưng giọng đọc vẫn phát, câu đang đọc dở cũng không dừng. `useLittleVoice` đã làm đúng: chặn giọng và huỷ câu đang đọc khi tắt tiếng, nên cùng một cài đặt có hai nghĩa ở hai màn.

## Cách làm

Phạm vi: chỉ màn gõ chính. Không sửa useLittleVoice.ts, voice-engine.ts, speech-engine.ts, SoundEngine, i18n hay settings-store. Không thêm dependency (Vitest chạy môi trường node, không có jsdom, nên logic chặn phải nằm ngoài hook để test được).

1. Viết docs/plans/20261225-tat-tieng-tat-giong-doc.md theo docs/plans/_template.md, trạng thái approved, trước khi sửa code.

2. Commit `test:` trước (test đỏ), rồi mới commit sửa code; commit sửa code không đụng file test.

3. Tạo typing-adventure/apps/web/src/lib/audio/speech-gate.ts, thuần TS, không React:
   - `createSpeechGate(getEngine: () => Pick<SpeechEngine, 'speakLetter' | 'speakWord' | 'cancel'>, isEnabled: () => boolean)` trả về `{ speakLetter, speakWord, cancel, sync }`.
   - speakLetter và speakWord: isEnabled() là false thì return, không gọi engine; ngược lại chuyển cho engine.
   - cancel: luôn gọi engine.cancel().
   - sync(): isEnabled() là false thì gọi engine.cancel(); là true thì không làm gì (không đọc lại câu cũ).

4. useSpeech.ts:
   - Tạo gate một lần (useMemo hoặc ref) với isEnabled = () => useSettingsStore.getState().soundEnabled. Đọc trực tiếp từ store để callback giữ tham chiếu ổn định và không bị closure cũ.
   - Lấy soundEnabled qua selector và thêm useEffect([soundEnabled, gate]) gọi gate.sync().
   - Giữ nguyên API trả về { speakLetter, speakWord, cancel } và phần setRate.

5. useGameEngine.ts: handleKeypress đang giữ closure cũ. play/playStep/playWrong từ useSound đổi theo soundEnabled nhưng không có trong mảng deps, nên tắt tiếng giữa ván thì hiệu ứng vẫn kêu, bật lại giữa ván thì vẫn im, cho tới khi deps khác đổi. Thêm play, playStep, playWrong, speakLetter, speakWord vào deps của useCallback đó. Không đổi nhánh soundMode, không đổi cài đặt soundMode. Các callback này chỉ đổi khi soundEnabled đổi nên không gây render thêm mỗi phím.

6. Phiếu này làm sau phiếu c300e66a (đọc hướng dẫn phím), cũng sửa useSpeech.ts và useGameEngine.ts. Đọc lại code hiện tại trước khi sửa: giữ mọi hàm đã thê

## Cách kiểm thử

Từ typing-adventure/: chạy `pnpm --filter @typing-adventure/web exec vitest run speech-gate`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, rồi `pnpm --filter @typing-adventure/web test:e2e mute-speech.spec.ts`. Kiểm tay: `pnpm dev`, mở menu chọn chế độ âm thanh đọc chữ, gõ vài chữ, bấm nút loa giữa ván: giọng dừng ngay, gõ tiếp thì im cả giọng lẫn hiệu ứng; bấm lại thì có tiếng trở lại. Lặp lại với chế độ đọc từ.

## Rủi ro

useSpeech.ts và useGameEngine.ts đang được nhiều phiếu khác sửa (Telex, đọc hướng dẫn phím, ngưỡng chính xác, chơi lại đúng bài, tách văn tự nhập), dễ xung đột; giữ diff nhỏ. Thêm deps vào handleKeypress làm listener bàn phím gắn lại khi bật hoặc tắt tiếng, không ảnh hưởng mỗi phím. Tính năng đọc hướng dẫn phím có thể có quy định riêng về tắt tiếng, cần đối chiếu plan của phiếu đó. speechSynthesis.cancel tác động toàn trang, nhưng màn gõ chính không chạy cùng lúc với màn dùng useLittleVoice. Giọng thật phụ thuộc trình duyệt nên e2e dùng bản giả.
