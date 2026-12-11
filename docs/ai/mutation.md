# Mutation testing

Công cụ: Stryker `@stryker-mutator/core` 9.6.1 + `@stryker-mutator/vitest-runner` 9.6.1 (pin exact; peer `vitest >=2.0.0`, repo `vitest@2.1.x`; core 10.x đòi `engines.node >=22`, repo/CI Node 20 nên chưa nâng).

- Phạm vi: `typing-adventure/packages/game-engine`, `mutate: src/**/*.ts` trừ `src/index.ts`, `src/types.ts`, `src/__tests__/**`.
- Config: `packages/game-engine/stryker.config.json`; report `reports/mutation/`, tạm `.stryker-tmp/` (đã ignore trong `.gitignore`).
- Chạy: `cd typing-adventure && pnpm --filter @typing-adventure/game-engine mutation`.
- Không đưa vào CI: mỗi lần ~95–99 s, score dao động 1 mutant vì test dùng random.

## Baseline

| Ngày | Phạm vi | Mutant | Score | Thời gian | Nguồn |
|---|---|---|---|---|---|
| 2026-10-30 | game-engine `src/**/*.ts` (15 file) | 2204 | 65.47% → 77.59% sau L06 | 96.80 s / 94.71 s | `docs/ai-levelup/learner/L06-spec-tdd/REPORT.md` |
| 2026-12-11 | như trên | — | chưa chạy lại | — | setup L6: sandbox chặn `pnpm install` (EPERM khi ghi `node_modules`) |

`thresholds.break` = 75.
