---
paths:
  - "typing-adventure/apps/web/src/lib/multiplayer/**/*.ts"
  - "typing-adventure/apps/web/server.ts"
---
# Multiplayer
- Server là nguồn sự thật cho điểm, thời gian và tiến độ.
- Mọi event từ client phải đi qua anti-cheat.
- Không broadcast dữ liệu user ngoài room.
- State room là `Map` in-memory, chỉ một instance, mất khi restart; Redis chưa được nối. Contract event ở `types.ts`, đổi event thì sửa cả server và `socket-client.ts`.
