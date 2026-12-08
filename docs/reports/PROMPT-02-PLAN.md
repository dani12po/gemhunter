# PROMPT-02 PLAN

## Sub-tasks (commit terpisah per T)

| #   | Task                                                      | Commit prefix                                     | Risiko                                                 |
| --- | --------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------ |
| T1  | package.json metadata + scripts + hapus bs58.d.ts         | chore(deps):                                      | Rendah                                                 |
| T2  | npm audit + upgrade next@latest + fix breaking changes    | chore(deps): security                             | Sedang — Next 15 breaking changes async params/cookies |
| T3  | env satu sumber (server.ts + client.ts) + migrasi pemakai | chore(env):                                       | Sedang — banyak pemakai tersebar                       |
| T4  | eslint.config.mjs + prettier + CI                         | chore(lint): + style: apply prettier + chore(ci): | Rendah                                                 |
| T5  | Security headers pindah ke next.config.js                 | chore(security):                                  | Rendah                                                 |
| T6  | Cleanup repo (gitignore, pindah reports, README)          | chore(cleanup):                                   | Rendah                                                 |

## File yang akan diubah

- package.json, src/types/bs58.d.ts (hapus)
- src/lib/env/server.ts (baru), src/lib/env/client.ts (baru)
- src/lib/explorer.ts (baru)
- src/lib/network/defaults.ts, src/components/shared/SolanaProvider.tsx
- src/app/api/subscription/verify/route.ts, src/lib/constants.ts
- src/app/create-token/page.tsx, src/app/burn-liquidity/page.tsx
- src/app/liquidity/page.tsx, src/components/swap/SwapUI.tsx
- next.config.js, vercel.json, vitest.config.ts
- .env.local.example, eslint.config.mjs (baru), .prettierrc.json (baru), .prettierignore (baru)
- .github/workflows/ci.yml (baru)
- src/app/layout.tsx (pindah require → import)
- docs/SECURITY_FINDINGS.md (baru/update)
- docs/reports/* → docs/archive/phase-reports/
