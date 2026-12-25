# Docker: image chạy thật kế thừa nguyên tầng build, mang theo devDependencies và mã nguồn lên VPS 1GB/25GB

## File thay đổi

- `docs/plans/20261225-docker-image-gon.md`
- `typing-adventure/Dockerfile`
- `typing-adventure/.dockerignore`
- `typing-adventure/apps/web/package.json`
- `typing-adventure/packages/db/package.json`
- `typing-adventure/pnpm-lock.yaml`
- `typing-adventure/deploy/check-image.sh`
- `typing-adventure/docs/DEPLOY_VPS.md`

## Requirements

| ID | Tiêu chí | Test |
|---|---|---|
| AC-01 | Tầng runner không kế thừa builder hay prod-deps, chỉ nhận file qua COPY --from; CMD vẫn là node --import tsx server.ts và tiến trình chạy bằng user node. | Đọc Dockerfile; `docker run --rm <image> id -un` in `node`; `docker inspect` cho thấy Cmd và User đúng. |
| AC-02 | Image không chứa gói @playwright/test, playwright, playwright-core, eslint, vitest, @stryker-mutator; không có apps/web/e2e, .next/cache và .next/standalone. | Chạy container với user root trên image vừa build: `ls /app/node_modules/.pnpm` không có mục BẮT ĐẦU bằng `@playwright+test@`, `playwright@`, `playwright-core@`, `eslint@`, `vitest@`, `@stryker-mutator+` (tên thư mục next có hậu tố playwright là hợp lệ); ba đường dẫn kia không tồn tại trước khi web khởi động. |
| AC-03 | Dung lượng image mới giảm ít nhất 40% so với image build từ Dockerfile cũ trên cùng máy và platform; hai con số được ghi trong plan để đưa vào mô tả PR. | Build bản cũ từ commit gốc và bản mới, so `docker image inspect -f '{{.Size}}'` của hai image, đối chiếu số trong plan. |
| AC-04 | Container web khởi động với mem_limit 640m và NODE_OPTIONS như compose: trang chủ trả 200, Socket.IO polling trả chuỗi bắt đầu bằng `0{`, và log không có việc Next tự cài gói hay lỗi thiếu module. | Chạy `deploy/check-image.sh <image>`; tự curl `/` và `/socket.io/?EIO=4&transport=polling`; đọc `docker logs`. |
| AC-05 | Từ image mới, với working dir /app/packages/db, `node_modules/.bin/prisma migrate deploy` áp hết migration lên DB trống và `node_modules/.bin/tsx prisma/seed.ts` chạy xong hai lần liên tiếp đều mã thoát 0. | check-image.sh chạy các lệnh trên Postgres 16 tạm; kiểm bảng _prisma_migrations có đủ migration và seed có dữ liệu. |
| AC-06 | check-image.sh trả mã khác 0 khi một kiểm tra sai và luôn dọn container, network tạm. | Chạy script với image cũ (có eslint, vitest): phải thất bại; sau đó `docker ps -a` và `docker network ls` không còn tài nguyên tạm của script. |
| AC-07 | Lockfile khớp package.json và không đổi phiên bản gói nào; lint, typecheck, test, build vẫn qua. | `pnpm install --frozen-lockfile` thành công; git diff pnpm-lock.yaml chỉ đổi phần importers; chạy db:generate rồi `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. |

## Vấn đề

Trong Dockerfile, tầng runner khai báo `FROM builder AS runner`, nên image production chứa toàn bộ node_modules (cả playwright, eslint, vitest, typescript), mã nguồn, test và cache build `.next/cache`. next.config.ts đã bật `output: 'standalone'` nhưng Dockerfile không dùng kết quả đó. Tài liệu DEPLOY_VPS.md phải khuyên chuyển package sang public vì image có thể vượt hạn mức 500MB. Lưu ý khi làm: web chạy `node --import tsx server.ts` (có Socket.IO), còn service migrate dùng chung image và gọi `node_modules/.bin/prisma` cùng `tsx prisma/seed.ts`, nên không thể chỉ chép standalone mà bỏ các phần này. Chưa đo dung lượng image hiện tại vì chỉ được đọc file.

## Cách làm

Giữ nguyên cách chạy (`node --import tsx server.ts`, WORKDIR /app/apps/web, prisma/tsx ở /app/packages/db/node_modules/.bin), nên KHÔNG sửa docker-compose.prod.yml, next.config.ts, deploy.yml (file khoá). Không dùng `.next/standalone`, vì server.js của nó không có Socket.IO.

0. Viết docs/plans/20261225-docker-image-gon.md theo _template, trạng thái approved. TRƯỚC khi sửa, build Dockerfile cũ (`docker build -t ta-web:before typing-adventure`) và ghi dung lượng.

1. Dependency chạy thật đang nằm nhầm ở devDependencies:
- apps/web/package.json: chuyển `tsx` và `typescript` sang `dependencies`. Cần typescript vì custom server nạp `next.config.ts` lúc chạy; thiếu nó Next có thể tự cài gói và chết với user node.
- packages/db/package.json: chuyển `prisma` và `tsx` sang `dependencies`.
- Giữ nguyên specifier. Cập nhật bằng pnpm 9.15.0 (`pnpm install --lockfile-only`); diff lockfile chỉ được đổi vị trí trong `importers`, không nâng phiên bản. Không sửa scripts.

2. Dockerfile:
- `base`: giữ như cũ.
- `manifests` FROM base: COPY lockfile, workspace, các package.json (dùng chung cho builder và prod-deps).
- `builder` FROM manifests: cài đủ, COPY . ., generate, build với ARG/ENV như cũ. Sau build xoá `apps/web/.next/cache`, `apps/web/.next/standalone` và mọi thư mục `__tests__` trong apps/web/src và packages/*/src.
- `prod-deps` FROM manifests: `pnpm install --frozen-lockfile --prod --filter "@typing-adventure/web..."` (kèm các workspace phụ thuộc), COPY packages/db/prisma, chạy `db:generate` để Prisma Client nằm trong node_modules của tầng này.
- Bẫy: `next` khai @playwright/test là optional peer đã được chốt trong lockfile, nên `--prod` vẫn kéo nó về. Trong prod-deps, xoá `node_modules/.pnpm/@playwright+test@*`, `playwright@*`, `playwright-core@*` và symlink gãy trỏ tới chúng. KHÔNG xoá thư mục `next@...(@playwright...)`: tên thư mục next/next-auth/@sentry có thể chứa chữ playwright, vì vậy glob phải neo ở đầu tên. Chỉ xoá trong cùng RUN với install để không để lại layer.


## Cách kiểm thử

Cần Docker chạy được. Từ gốc repo:
1. Build image cũ từ commit gốc (worktree tạm hoặc trước khi sửa): `docker build -t ta-web:before typing-adventure`.
2. Build bản mới: `docker build -t ta-web:after typing-adventure`. Dùng cùng --platform cho cả hai; deploy thật dùng linux/amd64.
3. `bash typing-adventure/deploy/check-image.sh ta-web:after ta-web:before`: phải qua hết và in dung lượng trước, sau.
4. `bash typing-adventure/deploy/check-image.sh ta-web:before`: phải thất bại.
5. Trong typing-adventure: `pnpm install --frozen-lockfile`, db:generate, lint, typecheck, test, build.
Không có Docker thì các tiêu chí về image là chưa kiểm được, không được coi là đạt.

## Rủi ro

- Đụng Dockerfile, package.json và pnpm-lock.yaml: cần người xem trước khi mở PR. Không tránh được vì Dockerfile là đối tượng của phiếu, còn tsx và prisma là dependency chạy thật.
- Cùng sửa web/package.json và lockfile với phiếu đăng nhập Google nên làm sau phiếu đó.
- next.config.ts được nạp lúc chạy: thiếu typescript, SWC hoặc src/lib/security-headers thì container chết khi khởi động; check-image.sh phải bắt được.
- Prisma Client phải generate trong tầng prod-deps, nếu không web và seed lỗi lúc gọi DB dù trang chủ vẫn trả 200.
- Mức giảm 40% chưa được đo. SWC, Prisma engines, Sentry vẫn phải giữ; nếu không đạt, tìm phần thừa theo số đo (`du` trong image), không bỏ gói cần để chạy.
- Build trên Mac ARM khác linux/amd64 của deploy; lần deploy thật đầu tiên cần theo dõi smoke test, rollback bằng image_tag cũ vẫn dùng được.
