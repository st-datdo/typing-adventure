# Plan: Xoá code chết lib/performance.ts và bỏ JSDoc ở lib/mistake-map.ts

Trạng thái: draft
Lesson/PR: không

## Mục tiêu
- Xoá `apps/web/src/lib/performance.ts`. Đã kiểm bằng grep toàn repo (`apps/`, `packages/`, `docs/`, `specs/`, `.claude/`): không file nào import `@/lib/performance` hoặc gọi `reportMetric`, `measureGameLoad`, `measureKeypressLatency`, `measureApiResponseTime`. Comment đầu file nói gửi lên "Vercel Analytics" nhưng code chỉ gọi Sentry.
- Bỏ khối JSDoc ở `apps/web/src/lib/mistake-map.ts`, vì CLAUDE.md cấm comment. Logic `safeMistakeMap` giữ nguyên.
- Không làm: nối `measureApiResponseTime` vào `apiClient` hoặc gắn đo latency vào `useGameEngine`/`GameEngine.tsx`. Chưa ai yêu cầu đo các chỉ số này; thêm sẽ là tính năng mới, cần spec riêng.

## Requirements
| ID | EARS | Test |
|---|---|---|
| DC-01 | WHEN cây source web được kiểm, THE SYSTEM SHALL không có file `apps/web/src/lib/performance.ts` (`existsSync` trả `false`). | `apps/web/src/lib/__tests__/dead-code-cleanup.test.ts` |
| DC-02 | WHEN đọc nội dung `apps/web/src/lib/mistake-map.ts`, THE SYSTEM SHALL không chứa comment nào (không có `/*` và không có dòng bắt đầu bằng `//`). | `apps/web/src/lib/__tests__/dead-code-cleanup.test.ts` |

## Ngoài phạm vi
- Thêm đo hiệu năng (API response time, keypress latency, game load) vào `lib/api/client.ts`, `hooks/useGameEngine.ts`, `components/game/GameEngine.tsx`.
- Gỡ dependency `@sentry/nextjs`. Gói này vẫn được dùng ở `sentry.*.config.ts`, `next.config.ts`, `global-error.tsx`, `ErrorBoundary.tsx`.
- Quét và xoá comment ở các file khác ngoài `mistake-map.ts`.

## Hành vi không đổi
- `safeMistakeMap` vẫn trả `{}` khi input không phải object thường, và chỉ giữ các value kiểu number. Diff chỉ xoá dòng comment, không đổi code. Hai route `api/admin/classrooms/[id]` và `api/analytics/mistake-heatmap` vẫn import được hàm này; kiểm bằng `pnpm typecheck`. Hiện chưa có unit test cho hàm này.
- Sentry ở client, server, edge và `ErrorBoundary` không bị đụng tới.

## File thay đổi
- `typing-adventure/apps/web/src/lib/__tests__/dead-code-cleanup.test.ts`: tạo test DC-01, DC-02, dùng `existsSync`/`readFileSync` giống `kr-assets.test.ts` (vai test-writer).
- `typing-adventure/apps/web/src/lib/performance.ts`: xoá file vì là code chết (vai implementer).
- `typing-adventure/apps/web/src/lib/mistake-map.ts`: xoá khối JSDoc (vai implementer).
- `docs/plans/`: chỉ chứa file plan của task này, do Hub ghi sau khi duyệt và commit cùng test.

## Interface chạm tới
- Bỏ các export `reportMetric`, `measureGameLoad`, `measureKeypressLatency`, `measureApiResponseTime` của `@/lib/performance`. Không có nơi nào dùng.
- Không thêm route, env hay dependency.

## Cách kiểm
- Vai test-writer: `pnpm --filter @typing-adventure/web exec vitest run dead-code-cleanup` phải đỏ. DC-01 đỏ vì file vẫn tồn tại (`expected true to be false`). DC-02 đỏ vì `mistake-map.ts` còn `/**`.
- Vai implementer: chạy lại lệnh trên, phải xanh. Sau đó chạy `pnpm typecheck` (0 lỗi), `pnpm test` (xanh) và `pnpm lint` (0 error).
- Chạy `grep -rn "lib/performance" apps packages`: không còn kết quả nào.

## Lịch sử
- v1 2026-12-14 15:43: bản đầu.
- 14/12/2026: duyệt
