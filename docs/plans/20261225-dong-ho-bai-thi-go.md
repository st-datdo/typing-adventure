# Plan: Đồng hồ bài thi gõ không render lại đoạn văn

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `docs/plans/20261225-bai-thi-go-dong-ho-dem-nguoc-k.md`

## Mục tiêu
- Khi đang thi mà không gõ, chỉ đồng hồ render lại, khoảng 1 lần mỗi giây; đoạn văn đứng yên.
- Bài thi vẫn kết thúc đúng 60 giây (trễ tối đa 200ms) và chỉ một lần.
- Không làm: tối ưu render ở mỗi phím gõ; không sửa `WordDisplay.tsx`, `typing-test-store.ts`, `time-attack-timer.ts`.

## File thay đổi
- `docs/plans/20261225-dong-ho-bai-thi-go.md`: plan này
- `docs/plans/20261225-bai-thi-go-dong-ho-dem-nguoc-k.md`: plan gốc của PTL
- `typing-adventure/apps/web/src/lib/countdown-timer.ts`: đếm ngược theo `Date.now()`, chỉ báo khi số giây hiển thị đổi
- `typing-adventure/apps/web/src/lib/__tests__/countdown-timer.test.ts`: test AC-03, AC-04, AC-05
- `typing-adventure/apps/web/src/components/typing-test/TypingTestClock.tsx`: component lá giữ state số giây
- `typing-adventure/apps/web/src/components/typing-test/TypingTest.tsx`: bỏ state `remaining` và interval
- `typing-adventure/apps/web/src/components/typing-test/__tests__/TypingTestClock.test.tsx`: test AC-02, AC-04, AC-07
- `typing-adventure/apps/web/e2e/typing-test-clock.spec.ts`: test AC-01, AC-06

## Interface chạm tới
- `startCountdown({ startTime, seconds, onSecond, onTimeUp }): () => void`
- `<TypingTestClock startTime={number | null} />`

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm typecheck && pnpm lint && pnpm test`: đạt, 0 lỗi
- `pnpm build`: đạt
- `PORT=<cổng trống> pnpm --filter @typing-adventure/web test:e2e typing-test-clock`: đạt

## Lịch sử
- v1 2026-12-25 00:53: bản đầu.
