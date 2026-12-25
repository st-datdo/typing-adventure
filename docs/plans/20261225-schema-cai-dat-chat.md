# Plan: Schema cài đặt chặt cho PUT /api/users/me/settings

Trạng thái: approved
Lesson/PR: phiếu "API lưu cài đặt cho qua khoá lạ, và ba cài đặt đang dùng không được kiểm tra giá trị"

## Mục tiêu
- SS-01: PUT nhận `breakMinutes` 0/15/20/30, `postureSeen` true/false, `ghostSource` off/best/average/last và gộp vào settings.
- SS-02: giá trị sai của các khoá đã khai báo trả 400, không ghi DB.
- SS-03: khoá không khai báo trong body không được ghi, cài đặt hợp lệ đi cùng vẫn lưu với status 200.
- SS-04: khoá lạ có sẵn trong DB bị bỏ ở lần lưu kế tiếp, khoá đã khai báo giữ nguyên giá trị.
- SS-05: `hideFromLeaderboard` được khai báo, lưu được và không mất khi lưu cài đặt khác.
- SS-06: mọi khoá store gửi qua `settingsSync.push` có trong schema; quên khai báo thì test đỏ.
- Không làm: báo 400 cho khoá lạ (sẽ làm mất cài đặt hợp lệ gửi cùng), xử lý hai request ghi song song, UI cho `hideFromLeaderboard`.

## File thay đổi
- `docs/plans/20261225-schema-cai-dat-chat.md`: plan này
- `docs/plans/20261225-api-luu-cai-dat-cho-qua-khoa-l.md`: plan của PTL
- `typing-adventure/apps/web/src/lib/settings-schema.ts`: schema tách khỏi route, hàm lọc khoá đã khai báo
- `typing-adventure/apps/web/src/lib/__tests__/settings-schema.test.ts`: test schema và hàm lọc
- `typing-adventure/apps/web/src/app/api/users/me/settings/route.ts`: dùng schema mới, lọc settings cũ khi gộp
- `typing-adventure/apps/web/src/app/api/users/me/settings/__tests__/settings-known-keys.test.ts`: test route SS-01..SS-05
- `typing-adventure/apps/web/src/stores/__tests__/settings-schema-contract.test.ts`: đối chiếu store với schema (SS-06)

## Interface chạm tới
- `lib/settings-schema.ts`: `userSettingsSchema`, `SERVER_ONLY_SETTING_KEYS`, `pickKnownSettings(value)`.
- `PUT /api/users/me/settings`: bỏ khoá lạ, kiểm tra thêm `breakMinutes`, `postureSeen`, `ghostSource`, `hideFromLeaderboard`. Auth, mã lỗi và dạng response giữ nguyên.
- Env/dependency mới: không.

## Cách kiểm
Trong `typing-adventure/`:
- `pnpm --filter @typing-adventure/web exec vitest run settings`: pass, các test settings sẵn có không phải sửa.
- `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`: 0 error.
- Tạm bỏ `ghostSource` khỏi schema: `settings-schema-contract.test.ts` đỏ; hoàn lại thì xanh.

## Lịch sử
- v1 2026-12-25 14:55: bản đầu. Đã tìm các chỗ đọc/ghi `User.settings`: ngoài route này chỉ có `ageGroup` (daily-challenge) và `hideFromLeaderboard` (daily-leaderboard-query); seed không ghi settings.
