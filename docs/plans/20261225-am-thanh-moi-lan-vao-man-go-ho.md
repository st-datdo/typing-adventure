# Âm thanh: mỗi lần vào màn gõ hoặc phòng đua lại tạo AudioContext mới và không bao giờ đóng

## File thay đổi

- `docs/plans/20261225-dung-chung-engine-am-thanh.md`
- `typing-adventure/apps/web/src/lib/audio/shared-engines.ts`
- `typing-adventure/apps/web/src/lib/audio/sound-engine.ts`
- `typing-adventure/apps/web/src/lib/audio/voice-engine.ts`
- `typing-adventure/apps/web/src/lib/audio/__tests__/shared-engines.test.tsx`
- `typing-adventure/apps/web/src/hooks/useSound.ts`
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`
- `typing-adventure/apps/web/src/hooks/useLittleVoice.ts`
- `typing-adventure/apps/web/e2e/audio-shared.spec.ts`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Năm instance useSound khác nhau, mỗi instance đều phát tiếng, chỉ tạo đúng 1 AudioContext. | Vitest shared-engines.test.tsx: render Probe dùng useSound 5 lần bằng renderToStaticMarkup, gọi playClick mỗi lần, bộ đếm constructor AudioContext giả bằng 1. |
| AC-02 | Năm instance useSpeech khác nhau, mỗi instance đều đọc chữ, chỉ đăng ký tối đa 1 listener voiceschanged. | Vitest shared-engines.test.tsx: render Probe dùng useSpeech 5 lần, gọi speakLetter mỗi lần với speechSynthesis giả, số lần addEventListener('voiceschanged') bằng 1. |
| AC-03 | useSound và useLittleVoice dùng chung một SoundEngine; useSpeech và VoiceEngine của useLittleVoice dùng chung một SpeechEngine. | Vitest: phát tiếng qua useSound rồi qua useLittleVoice().sound, chỉ có 1 AudioContext được tạo; gọi useSpeech().speakLetter rồi useLittleVoice().hasViVoice(), chỉ có 1 listener voiceschanged (giả fetch cho manifest). Đọc code: hai hook không còn gọi new SoundEngine() hay new SpeechEngine(). |
| AC-04 | Đổi soundEnabled có hiệu lực ngay ở lần phát kế tiếp cho cả useSound (màn gõ, phòng đua) và useLittleVoice (mini game), không cần mount lại. | Vitest: giữ API của cả hai hook đã render; setState soundEnabled=false rồi gọi play và sound thì không tạo thêm oscillator; đặt lại true rồi gọi thì có oscillator mới. |
| AC-05 | AudioContext chung tự phục hồi: state 'suspended' hoặc 'interrupted' thì init() gọi resume(); state 'closed' thì tạo context mới; state 'running' thì không làm gì thêm. | Vitest: AudioContext giả với từng state, đếm số lần resume và số lần tạo. Các test sẵn có trong fx-sound.test.ts vẫn đạt mà không phải sửa. |
| AC-06 | Trên trình duyệt thật, rời màn gõ sang trang khác trong app rồi quay lại nhiều lần vẫn chỉ có tối đa 1 AudioContext và tối đa 1 listener voiceschanged, và gõ phím sau khi quay lại không gây lỗi. | Playwright audio-shared.spec.ts: từ '/', mở menu sang /typing-test hoặc /adventure rồi về '/' bằng link trong app, lặp 5 lượt, mỗi lần về chờ quá thời gian làm ấm (khoảng 1,6 giây) và gõ một phím; kiểm hai bộ đếm và không có pageerror. |

## Vấn đề

useSound giữ SoundEngine trong useRef theo từng component và chủ động gọi prepare() để tạo AudioContext lúc rảnh, nhưng không có cleanup và SoundEngine không có hàm đóng. Mỗi lần rời rồi quay lại màn gõ hay phòng đua là thêm một AudioContext bị bỏ lại. useSpeech cũng tạo SpeechEngine mới mỗi lần mount, và engine này đăng ký listener voiceschanged mà không gỡ. Trong khi đó useLittleVoice đã dùng engine chung ở cấp module, nên hiện có hai cách quản lý cho cùng một lớp.

## Cách làm

Hướng: dùng engine chung ở cấp module, giữ suốt đời tab, KHÔNG đóng AudioContext khi unmount (đóng rồi tạo lại sẽ cắt đuôi tiếng 'complete' và làm trễ phím đầu).

0. Viết `docs/plans/20261225-dung-chung-engine-am-thanh.md` theo `_template.md`, trạng thái approved. Commit `test:` trước, commit sửa code sau và không đụng file test. Không thêm comment, không thêm dependency.

1. Tạo `lib/audio/shared-engines.ts`:
- `getSharedSound(): SoundEngine`: tạo lười một instance. Mỗi lần gọi đều gán `enabled = useSettingsStore.getState().soundEnabled` rồi trả về, để không còn phụ thuộc effect của màn nào chạy trước.
- `getSharedSpeech(): SpeechEngine`: tạo lười một instance.
- Không khởi tạo gì lúc import (an toàn khi SSR).

2. `useSound.ts`: bỏ `engineRef` và `getEngine`, dùng `getSharedSound()`. Giữ `soundEnabled` từ store cho effect làm ấm lúc rảnh (requestIdleCallback/setTimeout và cleanup như cũ). `play`/`playStep` lấy engine, thoát nếu `!enabled`, rồi `init()` và phát. Giữ nguyên API trả về; các callback nên có tham chiếu ổn định.

3. `useSpeech.ts`: bỏ `engineRef`, dùng `getSharedSpeech()`; giữ effect `setRate(speechRate)`. Giữ nguyên mọi logic mà các phiếu trước đã thêm vào file này (chặn giọng khi tắt tiếng, Telex, đọc hướng dẫn phím); chỉ đổi chỗ lấy engine.

4. `voice-engine.ts`: constructor nhận `speech: SpeechEngine = new SpeechEngine()` thay cho field tự tạo, phần còn lại giữ nguyên.

5. `useLittleVoice.ts`: bỏ `sharedSound`/`getSound` riêng, dùng `getSharedSound()`; `getVoice()` tạo `new VoiceEngine(getSharedSpeech())`. Effect theo `soundEnabled` chỉ còn việc gọi `getVoice().cancel()` khi tắt. Giữ khoảng cách BOING và `unlockAudio`.

6. `sound-engine.ts`: vì context giờ sống lâu, cần tự phục hồi:
- `prepare()`: nếu ctx đang `closed` thì tạo mới.
- `init()`: gọi `resume()` khi state khác `running` (gồm `interrupted` của Safari iOS), không chỉ khi `suspended`.
Không thêm hàm đóng vì không có nơi gọi.

7. Test đơn vị `lib/audio/__tests__/shared-engines.test.tsx`: Vit

## Cách kiểm thử

Trong typing-adventure/: `pnpm install`, `pnpm --filter @typing-adventure/db db:generate`, rồi:
- `pnpm --filter @typing-adventure/web exec vitest run shared-engines fx-sound`
- `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi)
- `pnpm --filter @typing-adventure/web exec playwright test audio-shared fx-qc-sound-perf`
- Nếu các phiếu trước đã có test giọng đọc (mute-speech, read-guide, voice-status) thì chạy lại chúng.
Phòng đua cần đăng nhập và Socket.IO nên không bắt buộc e2e: trang này chỉ dùng useSound và useSpeech, đã được test đơn vị phủ; kiểm thêm bằng cách đọc code rằng trang không tự tạo engine.

## Rủi ro

- useSpeech.ts còn được các phiếu 2712f854, c300e66a và 74b692bd sửa; phải làm trên code mới nhất và giữ nguyên logic của họ. Nếu c300e66a đã thêm hook tạo SpeechEngine hoặc listener riêng (useVoiceStatus), bộ đếm voiceschanged trong e2e có thể lớn hơn 1: khi đó chỉ đếm listener do SpeechEngine đăng ký hoặc kiểm rằng số listener không tăng sau mỗi lượt chuyển trang, không mở rộng phạm vi sang file của phiếu đó.
- Context sống suốt tab: nếu Safari iOS ngắt (khoá màn hình, cuộc gọi) mà không resume thì mất tiếng ở mọi màn, nên bước phục hồi trong init() là bắt buộc.
- Tránh vòng import: shared-engines import settings-store, còn settings-store không được import ngược lib/audio.
- Khi chạy test ở node, persist của settings-store không có localStorage và có thể in cảnh báo; điều này không ảnh hưởng setState.
