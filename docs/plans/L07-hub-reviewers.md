# Plan: Hub setup L7 · reviewer chỉ đọc + risk.sh theo mẫu Hub

Trạng thái: approved
Lesson/PR: Hub setup L7

## Mục tiêu
- 3 agent reviewer chỉ đọc (`Read, Grep, Glob`): spec, quality, security; đầu ra bảng `mức | file:dòng | vấn đề | đề xuất` + dòng cuối `VERDICT: OK|CHANGES`.
- `scripts/agent/risk.sh` theo danh sách mẫu mặc định của Hub + vùng rủi ro riêng của repo, fail closed, chỉ in dòng `path<TAB>lý do` cho file rủi ro cao.
- Không sửa code sản phẩm; `ci.yml` (đã chạy `test-risk.sh` trong `checks`) và `guard-diff.sh` (đã bảo vệ `scripts/agent/*`, `.claude/agents/*`) giữ nguyên.

## File thay đổi
- `docs/plans/L07-hub-reviewers.md`: plan này
- `.claude/agents/reviewer-spec.md`: thêm
- `.claude/agents/reviewer-quality.md`: thêm
- `.claude/agents/reviewer-security.md`: thêm
- `scripts/agent/risk.sh`: viết lại theo mẫu Hub
- `scripts/agent/test-risk.sh`: thay phần ca risk, giữ ca feature-map
- `CLAUDE.md`: thêm dòng reviewer trước khi mở PR, giữ ≤ 60 dòng

## Interface chạm tới
- `risk.sh`: stdin path → dòng 1 `risk=high|standard`, sau đó chỉ `path<TAB>lý do` cho file high (trước đây in mọi path kể cả `standard`). `feature-map.sh` chỉ đọc dòng 1, `pr-reviewer.md` đã mô tả `path<TAB>lý do`.
- Vùng riêng của repo: `**/(auth)/**`, `**/app/admin/**`, `**/app/api/admin/**`, `**/lib/admin-guard.ts`, `**/lib/rate-limit.ts`, `**/lib/security-headers.ts`, `**/next.config.*`, `**/lib/multiplayer/**`, `**/server.ts`, `**/packages/db/prisma/**`, `**/.env`, `**/.env.*`, `.mcp.json`, `tools/agent-board/**`, `.devcontainer/**`, config lint/build (`tsconfig*.json`, `eslint.config.*`, `vitest.config.*`, `turbo.json`, `.prettierrc*`, `.shellcheckrc`). Repo không có thanh toán.

## Cách kiểm
- `bash -n` + `shellcheck scripts/agent/*.sh`
- `bash scripts/agent/test-risk.sh` → 0 fail
- `git diff --name-only 7516ee8 HEAD | bash scripts/agent/risk.sh` → `risk=high`

## Lịch sử
- v1 2026-12-11 14:40: bản đầu.
