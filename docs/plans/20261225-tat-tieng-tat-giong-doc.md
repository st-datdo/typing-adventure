# Plan: Nút tắt âm thanh tắt luôn giọng đọc chữ và từ

Trạng thái: approved (PTL duyệt trong `20261225-nut-tat-am-thanh-khong-tat-gio.md`)
Lesson/PR: chưa có

## Mục tiêu
- AC-01..AC-06 theo bảng Requirements của plan PTL: `soundEnabled` tắt thì giọng đọc chữ và từ im ngay, bật lại thì đọc tiếp theo `soundMode`; hiệu ứng phím theo đúng nút loa từ phím kế tiếp.
- "Đọc hướng dẫn gõ" là trợ năng, vẫn đọc khi tắt tiếng (AC-01 của `20261225-tro-nang-doc-thanh-tieng-ten-p.md`); bấm nút loa không cắt câu hướng dẫn đang đọc.
- Cố ý không làm: sửa `useLittleVoice`, `voice-engine`, `speech-engine`, `SoundEngine`, i18n, settings-store.

## File thay đổi
- `docs/plans/20261225-nut-tat-am-thanh-khong-tat-gio.md`: plan của PTL
- `docs/plans/20261225-tat-tieng-tat-giong-doc.md`: plan này
- `typing-adventure/apps/web/src/lib/audio/speech-gate.ts`: chặn giọng theo `soundEnabled`, thuần TS
- `typing-adventure/apps/web/src/lib/audio/__tests__/speech-gate.test.ts`: AC-01, AC-02, AC-03
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`: đi qua gate, huỷ câu đang đọc khi tắt tiếng
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: thêm deps cho `handleKeypress`
- `typing-adventure/apps/web/e2e/mute-speech.spec.ts`: AC-01..AC-05

## Interface chạm tới
- Mới: `createSpeechGate(getEngine, isEnabled)` trả `{ speakLetter, speakWord, speakGuide, cancel, sync }`.
- `speakWord(word, lang = 'en')` của gate gọi `engine.speakSequence`, vì `SpeechEngine.speakWord` không nhận `lang` mà bài Telex cần giọng Việt.
- `useSpeech` giữ nguyên API; `speakGuide` qua gate để ghi nhận nguồn câu đang đọc, không bị chặn theo `soundEnabled`; `sync` chỉ chừa câu hướng dẫn. Phòng đua cũng dùng `useSpeech` nên giọng ở đó cũng theo `soundEnabled`, giống hiệu ứng của nó.

## Cách kiểm
- `pnpm --filter @typing-adventure/web exec vitest run speech-gate`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: qua, không có lỗi mới.
- `pnpm --filter @typing-adventure/web test:e2e mute-speech.spec.ts read-guide.spec.ts`: qua (cần máy mở được trình duyệt).

## Lịch sử
- v1 2026-12-25 14:56: bản đầu.
- v2 2026-12-25 15:07: theo review PR, `sync` xét câu đang đọc là hướng dẫn hay chữ/từ, không xét cài đặt `readGuide`; bật hướng dẫn thì chữ/từ đang đọc dở vẫn bị huỷ khi tắt tiếng.
