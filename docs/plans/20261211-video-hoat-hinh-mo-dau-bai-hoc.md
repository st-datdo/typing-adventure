# Plan: Giới thiệu bài học, hướng dẫn tư thế ngồi, nhắc nghỉ giải lao (ER)

Trạng thái: approved
Lesson/PR: Hub task b5cbe862 · L6 TDD

## Mục tiêu
- Ở chế độ Bài học, khi chọn một bài sẽ hiện màn giới thiệu trước khi gõ. Màn này liệt kê các phím mới của bài và chạy hoạt hình: SVG bàn tay có sẵn (`HandGuideView`) sáng ngón cần dùng, phím đang demo sáng lên, mỗi phím demo 3 lần, kèm lời thoại song ngữ qua i18n. Bài ôn tập (không có phím mới) hiện câu "ôn lại".
- Modal "Ngồi đúng cách" có checklist 4 mục (chân đặt phẳng, lưng thẳng, vai thả lỏng, hai ngón trỏ tìm gờ F/J). Modal tự hiện lần đầu vào màn chơi và mở lại được từ Cài đặt.
- Nhắc nghỉ: cộng dồn thời gian gõ của các ván đã xong trong phiên. Khi chạm mốc phụ huynh chọn (Tắt/15/20/30 phút, mặc định 20) thì sau màn kết quả hiện modal nghỉ với 3 động tác giãn tay. Bấm "Nghỉ xong rồi" thì đếm lại từ 0.
- Cố ý không làm: video thật, Web Speech đọc lời thoại, Little mode (đã có giới hạn lượt/ngày), khoá phụ huynh cho cài đặt nhắc nghỉ. Xem `## Ngoài phạm vi`.

## Requirements
| ID | EARS | Test |
|---|---|---|
| ER-01 | WHEN gọi `getLessonIntro(index, repeats = 3)` THE SYSTEM SHALL trả `{ newKeys, demo }`. `newKeys` là các ký tự của `LESSONS[index].chars` chưa có trong các bài trước, giữ thứ tự (bài 0 → `a s d f g h j k l`, bài 1 → `q w e r t y u i o p`, bài 2 → `z x c v b n m`, bài 3 và 4 → `[]`). `demo` lặp mỗi phím `repeats` lần liền nhau dạng `{ key, finger }`, với `finger = getFingerForKey(key)`. Index ngoài khoảng hoặc không nguyên thì xử lý như bài 0 | `packages/game-engine/src/__tests__/ergonomics.test.ts` |
| ER-02 | WHEN gọi `isBreakDue(playedSeconds, breakMinutes)` THE SYSTEM SHALL trả `true` khi và chỉ khi `breakMinutes > 0` và `playedSeconds >= breakMinutes * 60` (20 phút: 1199 → false, 1200 → true; 0 phút → luôn false) | `ergonomics.test.ts` |
| ER-03 | IF giá trị nhắc nghỉ không thuộc `BREAK_MINUTE_OPTIONS = [0, 15, 20, 30]` THEN THE SYSTEM SHALL dùng `DEFAULT_BREAK_MINUTES = 20`. Áp dụng cho `normalizeBreakMinutes` (engine), cho `setBreakMinutes` và `loadFromServer` của settings store. Store mới có `breakMinutes = 20`; khi đã đăng nhập, `setBreakMinutes(15)` gọi `updateSettings({ breakMinutes: 15 })` | `ergonomics.test.ts`, `apps/web/src/stores/__tests__/settings-ergonomics.test.ts` |
| ER-04 | WHEN settings store khởi tạo không có dữ liệu lưu THE SYSTEM SHALL đặt `postureSeen = false`. WHEN nạp dữ liệu persist đã có nhưng thiếu khoá `postureSeen` (người chơi cũ) THE SYSTEM SHALL đặt `postureSeen = true`. `setPostureSeen(true)` lưu vào localStorage | `settings-ergonomics.test.ts` |
| ER-05 | WHEN render `LessonIntroView` với bài 0 và bước demo `f` THE SYSTEM SHALL hiện 9 `kbd.intro-key[data-key]`; đúng một phím `data-key="f"` có lớp `intro-key--active`; `finger-left-index` có `finger--active`; chú thích bằng `tReplace(lang, 'introFingerKey', <tên ngón>, 'F')` ở cả `vi` và `en`. IF bài không có phím mới THEN hiện `t(lang, 'introReview')` và không có `kbd.intro-key` | `apps/web/src/components/game/__tests__/ergonomics-ui.test.tsx` |
| ER-06 | WHEN render `PostureGuideView` THE SYSTEM SHALL hiện 4 `li` lần lượt bằng `postureFeet`, `postureBack`, `postureShoulders`, `postureHomeKeys`; hai `kbd.home-bump` có chữ `F` và `J`; nút chữ `postureDone` (cả `vi` và `en`) | `ergonomics-ui.test.tsx` |
| ER-07 | WHEN render `BreakReminderView` với `minutes = 20` THE SYSTEM SHALL hiện tiêu đề `tReplace(lang, 'breakTitle', 20)`, 3 `li` bằng `breakStretch1..3` và nút chữ `breakDone` (cả `vi` và `en`) | `ergonomics-ui.test.tsx` |

## Ngoài phạm vi
- Video hay hoạt hình vẽ tay theo kịch bản riêng từng bài. Phần này chỉ dùng SVG bàn tay và phím có sẵn, cùng một kịch bản chung (phím mới → ngón → demo 3 lần).
- Đọc lời thoại bằng Web Speech. `SpeechEngine` hiện chỉ đọc chữ cái và từ, chưa chọn giọng theo `lang`. Để làm sau.
- Little mode (≤ 6 tuổi): đã có giới hạn lượt/ngày và `ParentGate`, nên không gắn nhắc nghỉ hay modal tư thế vào đó.
- Khoá phụ huynh (`ParentGate`) cho ô "Nhắc nghỉ" trong Cài đặt của chế độ kid/big. Thêm Zod cho `breakMinutes`/`postureSeen` ở `PUT /api/users/me/settings`: schema đang `.passthrough()` nên vẫn lưu được.
- Đếm thời gian theo đồng hồ thật (kể cả lúc không gõ) và giữ bộ đếm qua lần tải lại trang. Bộ đếm chỉ sống trong phiên, cộng `result.timeSeconds` của các ván đã xong.
- Giới thiệu bài cho các chế độ Cổ điển, Đua giờ, Thử thách và multiplayer.

## Hành vi không đổi
- Luật engine hiện có, gồm `createInitialState('lesson', …)` và `generateLessonWords`. Test hồi quy: toàn bộ `pnpm --filter @typing-adventure/game-engine test`.
- `HandGuideView` chỉ sáng ngón và hiện nhãn theo `expected`. Test: `apps/web/src/components/game/__tests__/HandGuide.test.tsx`.
- Settings store giữ mặc định và đồng bộ cũ (`effectsLevel`…). Test: `apps/web/src/stores/__tests__/settings-effects.test.ts`, `apps/web/src/app/api/users/me/settings/__tests__/settings-effects.test.ts`.
- Persist giữ `version: 1` (test `FX-14 persist keeps effectsLevel`). Người chơi đã có settings lưu (gồm mọi e2e seed bằng `seedSettings`) không bị modal tư thế tự bật (ER-04). Nhắc nghỉ mặc định 20 phút, các e2e ngắn hơn nhiều nên không chạm mốc. Test: `pnpm --filter @typing-adventure/web test`. E2E chạy được thì chạy.
- Khi có overlay mới đang mở, gõ phím không vào ván (dùng chung cơ chế `panel !== 'none'`).

## File thay đổi
Test (vai test-writer):
- `typing-adventure/packages/game-engine/src/__tests__/ergonomics.test.ts`: ER-01..03 (thêm).
- `typing-adventure/apps/web/src/stores/__tests__/settings-ergonomics.test.ts`: ER-03, ER-04 (thêm, theo mẫu `settings-effects.test.ts`).
- `typing-adventure/apps/web/src/components/game/__tests__/ergonomics-ui.test.tsx`: ER-05..07 (thêm, `renderToStaticMarkup`).
- `typing-adventure/apps/web/e2e/`: chỉ sửa nếu một spec e2e chọn bài học rồi gõ ngay (vd `kr-sidenav.spec.ts`) và cần bấm "Bắt đầu" để đóng màn giới thiệu.

Code (vai implementer):
- `typing-adventure/packages/game-engine/src/ergonomics.ts`: `getLessonIntro`, `isBreakDue`, `normalizeBreakMinutes`, `BREAK_MINUTE_OPTIONS`, `DEFAULT_BREAK_MINUTES`, `INTRO_DEMO_REPEATS`, type `LessonIntro`, `IntroStep` (thêm).
- `typing-adventure/packages/game-engine/src/index.ts`: export các mục trên (sửa).
- `typing-adventure/apps/web/src/stores/settings-store.ts`: `breakMinutes`, `postureSeen`, `setBreakMinutes`, `setPostureSeen`, đọc trong `loadFromServer`, option `merge` của persist: có state lưu mà thiếu `postureSeen` → `postureSeen: true`; giữ `version: 1` (sửa).
- `typing-adventure/apps/web/src/components/game/LessonIntro.tsx`: `LessonIntroView` (thuần, render được bằng static markup) và `LessonIntro` (có state: `setInterval` khoảng 900 ms đi qua `demo`; khi `usePrefersReducedMotion` thì đứng yên ở bước đầu; nút Bắt đầu có autoFocus) (thêm).
- `typing-adventure/apps/web/src/components/game/HandGuide.tsx`: export `FINGER_LABEL_KEYS` để `LessonIntro` dùng lại tên ngón, không chép bảng (sửa).
- `typing-adventure/apps/web/src/components/game/PostureGuide.tsx`: `PostureGuideView` (thêm).
- `typing-adventure/apps/web/src/components/game/BreakReminder.tsx`: `BreakReminderView` (thêm).
- `typing-adventure/apps/web/src/components/game/GameEngine.tsx`: thêm `Panel` `'posture' | 'lessonIntro' | 'break'`. Tự mở `posture` khi `!postureSeen`. Mở `lessonIntro` trong `handleLessonChange` và khi `handleModeChange('lesson')`. Cộng `result.timeSeconds` vào ref phiên; khi `isBreakDue` và màn kết quả đã đóng thì mở `break` (sửa).
- `typing-adventure/apps/web/src/components/settings/SettingsPanel.tsx`: ô chọn "Nhắc nghỉ sau" (Tắt/15/20/30) và nút "Xem cách ngồi đúng" (prop `onOpenPosture`) (sửa).
- `typing-adventure/packages/i18n/src/vi.ts`, `typing-adventure/packages/i18n/src/en.ts`: thêm `introFingerKey`, `introReview`, `introNewKeys`, `introStart`, `postureTitle`, `postureFeet`, `postureBack`, `postureShoulders`, `postureHomeKeys`, `postureDone`, `postureOpen`, `breakTitle`, `breakStretch1..3`, `breakDone`, `lblBreakMinutes`, `breakOff` (sửa).
- `typing-adventure/apps/web/src/styles/game.css`: style cho `.lesson-intro`, `.intro-key(--active)`, `.posture-guide`, `.home-bump`, `.break-reminder` (dùng `.ui-overlay` sẵn có, tôn trọng reduced motion) (sửa).

## Interface chạm tới
- Export mới từ `@typing-adventure/game-engine`: `getLessonIntro(index: number, repeats?: number): { newKeys: string[]; demo: { key: string; finger: Finger | null }[] }`, `isBreakDue(playedSeconds: number, breakMinutes: number): boolean`, `normalizeBreakMinutes(v: unknown): number`, `BREAK_MINUTE_OPTIONS`, `DEFAULT_BREAK_MINUTES`, `INTRO_DEMO_REPEATS`.
- `SettingsStore`: thêm field `breakMinutes`, `postureSeen` và action `setBreakMinutes`, `setPostureSeen`. Persist thêm `merge`, `version` giữ 1.
- `SettingsPanelProps`: thêm `onOpenPosture?: () => void`.
- Settings JSON trên server có thêm khoá `breakMinutes`, `postureSeen` (route passthrough, không đổi API, không migration Prisma).
- Không có dependency hay env mới.

## Cách kiểm
- Vai test-writer: `pnpm --filter @typing-adventure/game-engine exec vitest run ergonomics` và `pnpm --filter @typing-adventure/web exec vitest run ergonomics` phải đỏ. Lý do đỏ đúng: không import được `getLessonIntro`, `../LessonIntro`… (module/export chưa có) hoặc `breakMinutes` là `undefined`, không phải lỗi cú pháp test.
- Vai implementer: các lệnh trên xanh, rồi chạy `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 lỗi), `pnpm --filter @typing-adventure/web build`.
- Thử tay (`pnpm dev`, localStorage sạch): chọn tuổi → modal tư thế hiện, bấm xong thì tải lại không hiện nữa. Chọn Bài học → Home Row: tay và phím chạy demo A,A,A,S,S,S…, bấm Bắt đầu rồi gõ được. Bài "Home + Top" hiện câu ôn lại. Cài đặt → Nhắc nghỉ 15 phút. Để thử nhanh, đặt `breakMinutes` nhỏ qua devtools localStorage không được (normalize sẽ đưa về 20); thay vào đó chơi nhiều ván hoặc tạm sửa giá trị trong React devtools.
- `pnpm --filter @typing-adventure/web test:e2e` nếu môi trường có DB và trình duyệt; không chạy được thì ghi rõ trong tóm tắt.

## Lịch sử
- v1 2026-12-11 15:31: bản đầu.
- v2 2026-12-11 15:43: ER-04 bỏ nâng persist lên `version: 2` vì test có sẵn `FX-14 persist keeps effectsLevel` khẳng định `version` = 1 (vai implementer không được sửa test). Thay bằng option `merge`: có state lưu mà thiếu `postureSeen` → `true`. Test ER-04 kiểm theo hành vi (localStorage rỗng hoặc có state cũ), không gắn với cơ chế.
- 11/12/2026: duyệt
- v3 2026-12-14 09:57: (implementer) thêm `HandGuide.tsx` vào File thay đổi (chỉ export `FINGER_LABEL_KEYS`). Màn giới thiệu bài chờ SideNav đóng mới hiện (`introPending`), để không che danh sách bài khi đang chọn; nhắc nghỉ cũng chờ nav đóng. Thêm khoá i18n `breakMinutesUnit` cho ô chọn phút.
- 14/12/2026: chấp nhận thêm `typing-adventure/packages/i18n/src/en.ts`
