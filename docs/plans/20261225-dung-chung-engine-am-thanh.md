# Plan: Dùng chung một engine âm thanh và một engine giọng đọc cho cả tab

Trạng thái: approved (PTL duyệt trong `20261225-am-thanh-moi-lan-vao-man-go-ho.md`)
Lesson/PR: chưa có

## Mục tiêu
- AC-01..AC-06 theo bảng Requirements của plan PTL: vào lại màn gõ, phòng đua hay mini game bao nhiêu lần cũng chỉ có một `AudioContext` và một listener `voiceschanged` của `SpeechEngine`.
- `AudioContext` sống suốt đời tab nên tự phục hồi khi bị `suspended`, `interrupted` hoặc `closed`.
- Cố ý không làm: đóng `AudioContext` khi unmount (cắt đuôi tiếng 'complete', trễ phím đầu); sửa `useVoiceStatus`, `speech-engine`, `speech-gate`, settings-store.

## File thay đổi
- `docs/plans/20261225-am-thanh-moi-lan-vao-man-go-ho.md`: plan của PTL
- `docs/plans/20261225-dung-chung-engine-am-thanh.md`: plan này
- `typing-adventure/apps/web/src/lib/audio/shared-engines.ts`: engine chung cấp module, tạo lười
- `typing-adventure/apps/web/src/lib/audio/sound-engine.ts`: tự phục hồi context
- `typing-adventure/apps/web/src/lib/audio/voice-engine.ts`: nhận `SpeechEngine` từ ngoài
- `typing-adventure/apps/web/src/lib/audio/__tests__/shared-engines.test.tsx`: AC-01..AC-05
- `typing-adventure/apps/web/src/hooks/useSound.ts`: dùng engine chung
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`: dùng engine chung, giữ nguyên speech gate
- `typing-adventure/apps/web/src/hooks/useLittleVoice.ts`: dùng engine chung
- `typing-adventure/apps/web/e2e/audio-shared.spec.ts`: AC-06

## Interface chạm tới
- Mới: `getSharedSound(): SoundEngine`, mỗi lần gọi đều gán `enabled` theo `soundEnabled` hiện tại; `getSharedSpeech(): SpeechEngine`.
- `new VoiceEngine(speech?: SpeechEngine)`.
- API trả về của `useSound`, `useSpeech`, `useLittleVoice` giữ nguyên.

## Cách kiểm
- `pnpm --filter @typing-adventure/web exec vitest run shared-engines fx-sound speech-gate voice-status`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: qua, không có lỗi mới.
- `pnpm --filter @typing-adventure/web test:e2e audio-shared.spec.ts fx-qc-sound-perf.spec.ts mute-speech.spec.ts read-guide.spec.ts`: qua (cần máy mở được trình duyệt).
- `useVoiceStatus` ở màn gõ có listener `voiceschanged` riêng và tự gỡ khi unmount. Vì vậy e2e kiểm: ở trang ngoài màn gõ còn tối đa 1 listener, và số listener ở màn gõ không tăng sau mỗi lượt.

## Lịch sử
- v1 2026-12-25 15:48: bản đầu.
