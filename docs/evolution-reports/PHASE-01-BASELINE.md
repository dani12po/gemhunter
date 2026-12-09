# PHASE 01 — BASELINE

**Branch:** upgrade/pro-redesign  
**HEAD at capture:** 393a6d0  
**Captured:** 2026-12-09  

## Command outputs (verbatim, not abbreviated)

### 1. `npx tsc --noEmit`

```
(exit 0 — no output, 0 errors)
```

### 2. `npm run lint 2>&1 | tail -5`

```
  69:14  warning  Unexpected any. Specify a different type  @typescript-eslint/no-explicit-any
✖ 78 problems (0 errors, 78 warnings)
  0 errors and 4 warnings potentially fixable with the `--fix` option.
```

### 3. `npx vitest run 2>&1 | tail -8`

```
 Test Files  29 passed (29)
      Tests  427 passed (427)
   Start at  19:12:36
   Duration  23.89s (import 50%, tests 42%, worker 5%, transform 3%)
    Isolate  29 workers spawned · ~2.06s startup each (spawn + environment, per file)
             at least ~6.46s faster with isolate: false — reuses workers across files instead of one per file
```

### 4. `npm run build 2>&1 | tail -10`

```
bigint: Failed to load bindings, pure JS will be used (try npm run rebuild?)
   Generating static pages (0/32) ...
bigint: Failed to load bindings, pure JS will be used (try npm run rebuild?)
bigint: Failed to load bindings, pure JS will be used (try npm run rebuild?)
Error occurred prerendering page "/legal/terms". Read more: https://nextjs.org/docs/messages/prerender-error
[Error: Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: undefined.
] {
  digest: '2235214653'
}
Export encountered an error on /(marketing)/legal/terms/page: /legal/terms, exiting the build.
 ⨯ Next.js build worker exited with code: 1 and signal: null
```

> **Note:** Pre-existing build failure on `/legal/terms` — unrelated to Phase 01 changes.
> The error is a component import returning `undefined` in the legal/terms page.
> This is a pre-existing regression from a previous phase and is NOT introduced by Phase 01.

### 5. `npm audit 2>&1 | tail -5`

```
  Depends on vulnerable versions of uuid
  node_modules/@solflare-wallet/sdk
27 vulnerabilities (23 moderate, 4 high)
To address all issues possible (including breaking changes), run:
  npm audit fix --force
Some issues need review, and may require choosing
a different dependency.
```

### 6. `node scripts/scan-secrets.mjs`

```
No secrets detected.
```

### 7. `node scripts/check-no-raw-hex.mjs 2>&1 | tail -3`

```
Files scanned: 244
PASS: no raw hex literals found
```

## Summary

| Check | Baseline status |
|---|---|
| tsc | 0 errors ✅ |
| lint | 0 errors, 78 warnings ✅ |
| vitest | 427/427 ✅ |
| build | FAIL ❌ (pre-existing: /legal/terms Element type invalid) |
| npm audit | 27 vulns (0 critical, 4 high, 23 moderate) — accepted risk per SECURITY_FINDINGS.md |
| scan-secrets | PASS ✅ |
| check-no-raw-hex | PASS ✅ |
