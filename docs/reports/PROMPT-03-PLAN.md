# PROMPT-03 PLAN — T3 + T4 + T5 (lanjutan)

Lanjutan sesi T1+T2 (commit fe97cc0). Fokus: komponen, halaman referensi, migrasi minimal.

## Urutan
1. Deps: @radix-ui/* (dialog, dropdown-menu, tabs, tooltip, switch, select, popover, slot) + sonner; dev: jsdom + @testing-library/react (untuk tes komponen).
2. `src/components/ui/` — rewrite: Button (CVA + Slot, mapping variant lama), Card(+subs), Badge, Input/Textarea/Label, Select/Switch/Tabs/Tooltip/DropdownMenu/Dialog (Radix), Toast→sonner (Toaster di layout), DataTable (sort/sticky/keyboard/density/card-mode), AddressChip+CopyButton, TxLink, TokenAvatar, NetworkPill, ScoreRing, RiskMeter, Banner, PageHeader, Skeleton, EmptyState, ErrorState, StaleDataBadge (lucide icons), StatCard (tanpa hex). Barrel index.ts.
3. Hapus: GemButton, Toast, useToast, Modal (dialog Radix pengganti), Panel (merge ke Card).
4. Migrasi: ai-research, burn-liquidity, subscription, create-token, developer, liquidity, TokenScanner, TokenCard, Header, dashboard/scanner, page.tsx, SwapUI (toast→sonner), TokenSelectorModal, RpcConfigBanner, ErrorBoundary — ganti emoji dengan lucide, hapus hex di komponen.
5. wallet.css terpisah, next.config images allowlist (TokenAvatar).
6. `src/app/(dev)/_design/page.tsx` (non-prod only).
7. Tes: `src/components/ui/__tests__/components.test.tsx` (jsdom), vitest config include tsx.
8. TEMP classes di globals.css yang pemakainya sudah nol → hapus (btn-* setelah migrasi).

## Risiko
- lucide-react versi (^1.89.0) — cek API saat pakai.
- Sonner Toaster 'use client' + layout server — pakai dynamic import.
- Bundle /app/* — pantau.

## STOP-condition
- Build gagal 3x pada masalah sama.
