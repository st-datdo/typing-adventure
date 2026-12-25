# Plan: Bài học gõ dấu tiếng Việt kiểu Telex

Trạng thái: approved
Lesson/PR: phiếu Hub, theo plan PTL `docs/plans/20261225-bai-hoc-go-dau-tieng-viet-kieu.md`

## Mục tiêu
- Thêm 3 bài Telex ở cuối `LESSONS`: chữ có dấu, dấu thanh, từ có dấu. `gameState.text` vẫn là dãy phím ASCII; từ có dấu chỉ là lớp hiển thị.
- Phát hiện bộ gõ đang bật trong bài Telex, hướng dẫn tắt và không tính lỗi oan.
- Không làm: cách gõ Telex khác (dấu thanh giữa từ, `uow`), VNI, sửa lỗi có sẵn "Chơi lại dùng bộ từ riêng thay cho bài".

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| TLX-01 | `toTelexKeys` đổi 7 chữ có dấu và 5 dấu thanh, phím dấu thanh ở cuối âm tiết; NFD như NFC | `telex.test.ts` |
| TLX-02 | 3 bài ở cuối `LESSONS`, đủ chữ và dấu, mỗi bài từ 12 từ, chỉ sinh a–z và dấu cách | `telex.test.ts`, `lessons-numbers.test.ts` |
| TLX-03 | Màn chơi hiện từ có dấu, dãy phím và phím kế tiếp, khớp bàn phím ảo và hình tay | `telex-ui.test.tsx`, `telex.test.ts`, E2E |
| TLX-04 | Gõ đúng cả bài khi tắt bộ gõ được 100%, không có thông báo | E2E |
| TLX-05 | Bộ gõ đổi chữ thì hiện hướng dẫn, không tính lỗi; xác nhận thì bài bắt đầu lại | `ime-detect.test.ts`, E2E |
| TLX-06 | Đủ khoá vi/en; màn giới thiệu có quy tắc và lời nhắc tắt bộ gõ | `telex-i18n.test.ts`, `telex-ui.test.tsx` |
| TLX-07 | Đọc từ có dấu bằng giọng Việt, không có giọng thì im; bài thường vẫn đọc tiếng Anh | E2E |

## File thay đổi
- `docs/plans/20261224-bai-hoc-telex.md`: plan này
- `docs/plans/20261225-bai-hoc-go-dau-tieng-viet-kieu.md`: plan của PTL
- `README.md`: danh sách bài
- `typing-adventure/packages/game-engine/src/telex.ts`: `toTelexKeys`, `TELEX_LESSONS`
- `typing-adventure/packages/game-engine/src/types.ts`: `LessonDef.telexWords`, `LessonDef.telexRules`
- `typing-adventure/packages/game-engine/src/words.ts`: nối 3 bài, `getTelexPrompt`
- `typing-adventure/packages/game-engine/src/curriculum.ts`: 3 bài vào nhóm Luyện thêm
- `typing-adventure/packages/game-engine/src/index.ts`: export
- `typing-adventure/packages/game-engine/src/__tests__/telex.test.ts`: TLX-01, 02, 03
- `typing-adventure/packages/game-engine/src/__tests__/lessons-numbers.test.ts`: thứ tự bài
- `typing-adventure/packages/game-engine/src/__tests__/curriculum.test.ts`: nhóm bài
- `typing-adventure/packages/game-engine/src/__tests__/words.test.ts`: đang khoá cứng 13 bài (thêm so với plan PTL)
- `typing-adventure/packages/i18n/src/vi.ts`: tên bài, mục tiêu, hướng dẫn, thông báo bộ gõ
- `typing-adventure/packages/i18n/src/en.ts`: như trên
- `typing-adventure/apps/web/src/lib/lesson-label.ts`: nhãn, mục tiêu, hướng dẫn
- `typing-adventure/apps/web/src/lib/ime-detect.ts`: `isImeInput`
- `typing-adventure/apps/web/src/lib/__tests__/ime-detect.test.ts`: TLX-05
- `typing-adventure/apps/web/src/lib/__tests__/telex-i18n.test.ts`: TLX-06
- `typing-adventure/apps/web/src/lib/__tests__/lesson-label.test.ts`: bảng mục tiêu phải đủ mọi bài (thêm so với plan PTL)
- `typing-adventure/apps/web/src/hooks/useSpeech.ts`: chọn ngôn ngữ khi đọc từ
- `typing-adventure/apps/web/src/hooks/useGameEngine.ts`: đọc từ có dấu
- `typing-adventure/apps/web/src/components/game/TelexPrompt.tsx`: khung từ và dãy phím
- `typing-adventure/apps/web/src/components/game/ImeNotice.tsx`: hướng dẫn tắt bộ gõ
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`: quy tắc và lời nhắc
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: nối vào màn chơi
- `typing-adventure/apps/web/src/components/game/__tests__/telex-ui.test.tsx`: TLX-03, 06
- `typing-adventure/apps/web/src/components/layout/__tests__/SideNav-lessons.test.tsx`: số bài
- `typing-adventure/apps/web/src/styles/game.css`: khung Telex
- `typing-adventure/apps/web/e2e/telex-lesson.spec.ts`: TLX-03, 04, 05, 07

## Interface chạm tới
- `@typing-adventure/game-engine`: thêm `toTelexKeys`, `TELEX_LESSONS`, `getTelexPrompt`, type `TelexRule`, `TelexPrompt`.
- `useSpeech().speakWord(word, lang = 'en')`. Route HTTP, env, dependency: không.

## Cách kiểm
- Từ `typing-adventure/`: `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm build`.
- Có PORT trong môi trường: `pnpm --filter @typing-adventure/web test:e2e telex-lesson`.

## Lịch sử
- v1 2026-12-25 01:13: bản đầu. Mục "Cách làm" của plan PTL bị cắt giữa bước 2; phần còn lại suy ra từ Requirements, Rủi ro và danh sách file.
