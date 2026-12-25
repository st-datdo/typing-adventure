# Plan: Image Docker chạy thật gọn hơn

Trạng thái: approved
Lesson/PR: phiếu Hub, plan của PTL ở `20261225-docker-image-chay-that-ke-thua.md`

## Mục tiêu
- Image chạy thật chỉ có dependency production, kết quả build và mã nguồn cần lúc chạy; không có playwright, eslint, vitest, test hay cache build.
- Service `web` và `migrate` chạy như cũ, cùng lệnh và cùng đường dẫn.
- Không làm: dùng `.next/standalone` (không có Socket.IO), sửa `docker-compose.prod.yml`, `next.config.ts`, `deploy.yml`.

## File thay đổi
- `docs/plans/20261225-docker-image-chay-that-ke-thua.md`: plan gốc của PTL
- `docs/plans/20261225-docker-image-gon.md`: plan này
- `typing-adventure/Dockerfile`: tách tầng `manifests`, `builder`, `prod-deps`, `runner`
- `typing-adventure/.dockerignore`: bỏ docs, e2e, kết quả Stryker khỏi build context
- `typing-adventure/apps/web/package.json`: `tsx`, `typescript` sang `dependencies`
- `typing-adventure/packages/db/package.json`: `prisma`, `tsx` sang `dependencies`
- `typing-adventure/pnpm-lock.yaml`: đổi vị trí trong `importers`
- `typing-adventure/deploy/check-image.sh`: kiểm image
- `typing-adventure/docs/DEPLOY_VPS.md`: cách kiểm image, ghi chú dung lượng

## Interface chạm tới
- `deploy/check-image.sh <image> [image-cũ]`; env tuỳ chọn `MIN_REDUCTION` (40), `WAIT_SECONDS` (90).
- `NEXT_PUBLIC_*` được khai lại ở `runner`: image cũ thừa hưởng từ `builder`, còn `server.ts` và `next.config.ts` đọc các biến này lúc chạy.

## Cách kiểm
Cần Docker, từ gốc repo, cùng `--platform` cho hai bản:
1. Ở commit gốc `78ea1b9`: `docker build -t ta-web:before typing-adventure`.
2. Ở nhánh này: `docker build -t ta-web:after typing-adventure`.
3. `bash typing-adventure/deploy/check-image.sh ta-web:after ta-web:before`: mã thoát 0.
4. `bash typing-adventure/deploy/check-image.sh ta-web:before`: mã thoát khác 0, sau đó `docker ps -a` và `docker network ls` không còn `ta-check-*`.
5. Trong `typing-adventure`: `pnpm install --frozen-lockfile`, db:generate, lint, typecheck, test, build.

## Kết quả đo
| Image | Dung lượng |
|---|---|
| `ta-web:before` | CHƯA ĐO |
| `ta-web:after` | CHƯA ĐO |

Máy làm phiếu không có quyền dùng Docker. AC-01 đến AC-06 còn phải kiểm trên image thật; AC-03 cần điền hai con số vào bảng trên trước khi mở PR.

Đã kiểm thay thế trên macOS arm64, Node 20.19, dựng cây thư mục theo đúng các bước của `prod-deps` và `runner`:
- `.pnpm` không còn gói bị cấm; trước khi xoá playwright không có symlink gãy, sau khi xoá có 4 cái trỏ tới playwright và đã dọn.
- Trên PGlite: `prisma migrate deploy` áp đủ 8 migration; seed 2 lần mã thoát 0. Seed chạy bằng `node --import tsx` vì sandbox chặn socket của CLI `tsx`.
- `node --import tsx server.ts`: `/`, `/login`, `/api/wordpacks` trả 200, Socket.IO trả `0{`, log không có cài gói hay thiếu module.
- `du` trên macOS, chỉ để tham khảo: `node_modules` 889MB xuống 718MB; `.next` 404MB, còn `apps/web` sau khi bỏ cache và standalone là 17MB. Bản cũ còn có thể ghi `.next` thêm một lần ở layer `chown -R`.
- `check-image.sh` với `docker` và `curl` giả: nhánh đạt trả 0, 7 nhánh hỏng đều trả 1, lần nào cũng gọi lệnh dọn.

## Lịch sử
- v1 2026-12-25 17:16: bản đầu. Không build được image cũ trước khi sửa vì không có Docker; build từ commit gốc khi đo.
