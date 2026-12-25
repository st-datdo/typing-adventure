# Plan: Đọc thành tiếng tên phím và ngón cần dùng

Trạng thái: approved (PTL duyệt trong `20261225-tro-nang-doc-thanh-tieng-ten-p.md`)
Lesson/PR: chưa có

## Mục tiêu
- AC-01..AC-07 theo bảng Requirements của plan PTL: công tắc "Đọc hướng dẫn gõ" trong nhóm "Trợ năng", mặc định tắt; khi bật, mỗi vị trí cần gõ được đọc một câu gồm tên phím và ngón theo ngôn ngữ đang chọn.
- Thiếu giọng của ngôn ngữ đang chọn thì nhóm "Trợ năng" nói rõ lý do, app vẫn chạy như cũ.
- Cố ý không làm: đọc hướng dẫn ở phòng đua, mini game và chế độ bé nhỏ; đổi hành vi `speakLetter`, `speakWord`, `speakSequence`, `speakAsync`; tăng `version` của persist.

## File thay đổi
- `docs/plans/20261225-tro-nang-doc-thanh-tieng-ten-p.md`: plan của PTL
- `docs/plans/20261225-doc-huong-dan-phim.md`: plan này
- `typing-adventure/apps/web/src/lib/audio/speech-engine.ts`: `getVoiceStatus`, `subscribeVoices`, `speakGuide`
- `typing-adventure/apps/web/src/lib/audio/__tests__/voice-status.test.ts`: AC-05
- `typing-adventure/apps/web/src/lib/read-guide.ts`: câu hướng dẫn, hàm thuần
- `typing-adventure/apps/web/src/lib/__tests__/read-guide.test.ts`: AC-02
- `typing-adventure/apps/web/src/hooks/useVoiceStatus.ts`: trạng thái giọng theo `voiceschanged`
- `typing-adventure/apps/web/src/hooks/useReadGuide.ts`: đọc và huỷ theo vị trí
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`: thêm `speakGuide`
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: nhường lời đọc cho hướng dẫn
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: gắn hook, dừng khi có bảng, menu, xong ván, rời trang
- `typing-adventure/apps/web/src/components/settings/ToggleField.tsx`: tách công tắc sẵn có khỏi `AccessibilityFields.tsx` để `ReadGuideField` dùng lại, tránh import vòng
- `typing-adventure/apps/web/src/components/settings/ReadGuideField.tsx`: công tắc và thông báo giọng
- `typing-adventure/apps/web/src/components/settings/__tests__/ReadGuideField.test.tsx`: AC-01, AC-05
- `typing-adventure/apps/web/src/components/settings/AccessibilityFields.tsx`: gắn công tắc thứ ba
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `readGuide`
- `typing-adventure/apps/web/src/stores/__tests__/settings-read-guide.test.ts`: AC-01, AC-07
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: validate `readGuide`
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-read-guide.test.ts`: AC-07
- `typing-adventure/packages/i18n/src/vi.ts`: chữ tiếng Việt
- `typing-adventure/packages/i18n/src/en.ts`: chữ tiếng Anh
- `typing-adventure/apps/web/e2e/read-guide.spec.ts`: AC-01, AC-03..AC-07

## Interface chạm tới
- Store: `readGuide: boolean`, `setReadGuide(value: boolean)`.
- HTTP: `PUT /api/users/me/settings` nhận thêm `readGuide?: boolean`.
- `getVoiceStatus(lang): 'ready' | 'missing' | 'unsupported'`, `subscribeVoices(cb): () => void`, `SpeechEngine.speakGuide(text, lang)`.
- `readGuideText({ expected, needsBackspace, keypad, lang }): string | null`.
- `useReadGuideReady(): boolean`, `useReadGuide({ gameState, paused })`.
- `AccessibilityFieldsView` nhận thêm `children` tuỳ chọn.
- Env/dependency mới: không.

## Cách kiểm
- `pnpm --filter @typing-adventure/web exec vitest run read-guide ReadGuideField voice-status`: xanh.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: không lỗi.
- `pnpm --filter @typing-adventure/web test:e2e read-guide.spec.ts`: xanh, cần máy có trình duyệt.

## Lịch sử
- v1 2026-12-25 13:14: bản đầu. Mục "Cách làm" 4 của plan PTL bị cắt ở "Mọi chữ lấy từ"; phần còn lại (i18n, hook, GameEngine, useGameEngine, ReadGuideField) lấy theo danh sách file, Requirements và Rủi ro. `needsBackspace` được xét trước `expected`, vì lỗi ở ký tự cuối làm `expected` là null mà vẫn phải xoá.
