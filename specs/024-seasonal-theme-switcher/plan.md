# Implementation Plan: Seasonal Theme Switcher

## 1. Database (`prisma/schema.prisma`)
- Add `seasonalTheme String @default("NONE")` to `model AppConfig`.
- Sync schema with `npx prisma db push` and regenerate Prisma Client with `npx prisma generate`.

## 2. Backend (`server/`)
- **`server/utils/schemas.ts`**:
  - Export `SEASONAL_THEMES = ['NONE', 'WINTER_XMAS', 'TET_LUNAR', 'HALLOWEEN'] as const`.
  - Add `seasonalTheme: E(SEASONAL_THEMES)` to `COMMERCE_MODE_UPDATE_SCHEMA`.
- **`server/modules/system/system.service.ts`**:
  - Export `SeasonalTheme` union type and `normalizeSeasonalTheme()`.
  - Include `seasonalTheme: true` in `STATUS_SELECT` and `seasonalTheme: SeasonalTheme` in `SystemCommerceStatus`.
  - Update `getSystemStatus()` to return `seasonalTheme` (fallback `'NONE'`).
  - Update `updateCommerceMode()` to accept optional `seasonalTheme`, preserve existing value when omitted, upsert into `AppConfig`, invalidate `system` cache scope, and return updated status.
- **`server/modules/system/system.routes.ts`**:
  - Pass validated `seasonalTheme` from `PATCH /api/admin/system/commerce-mode` to `updateCommerceMode()`.

## 3. Frontend State & API (`src/`)
- **`src/types/index.ts`**: Export `SeasonalTheme` type and extend `SystemCommerceStatus` with `seasonalTheme: SeasonalTheme`.
- **`src/services/api.ts`**: Extend `systemService.updateCommerceMode` payload with optional `seasonalTheme?: SeasonalTheme`.
- **`src/context/SystemStatusContext.tsx`**: Normalize and expose `seasonalTheme` (default `'NONE'`).

## 4. Admin Dashboard UI (`src/pages/admin/components/overview/CommercePauseControlCard.tsx`)
- Add a compact **Giao diện theo mùa (`Seasonal Theme`)** row inside the existing `Commerce Pause` accordion panel with 4 quick-select pills:
  - `Mặc định (NONE)`
  - `Giáng sinh / Mùa đông (WINTER_XMAS)`
  - `Tết Nguyên Đán (TET_LUNAR)`
  - `Halloween (HALLOWEEN)`
- Clicking any pill immediately calls `systemService.updateCommerceMode({ seasonalTheme })`, updates `SystemStatusContext`, and displays confirmation feedback.
- Display a subtle active seasonal badge in the collapsed accordion trigger bar whenever `seasonalTheme !== 'NONE'`.

## 5. Public Seasonal Asset & Single Component
- **Optimized Asset**: Save transparent WebP illustration of the Mikasa V200W Christmas tree at `public/images/seasonal/xmas-tree-mikasa.webp` (with crisp fallback / clean alpha keying).
- **Single Component (`src/components/common/SeasonalOverlay.tsx`)**:
  - Export `<SeasonalOverlay theme={theme} />`.
  - Immediately return `null` when `theme === 'NONE'`.
  - Pure HTML5 `<canvas>` loop with `<= 35` desktop particles and `<= 16` mobile particles, DPR capped at 2, visibility pause, and `prefers-reduced-motion` support:
    - `WINTER_XMAS`: Falling snow (crisp & soft blurred particles, opacity `0.25–0.75`, subtle diagonal drift).
    - `TET_LUNAR`: Tumbling pink peach (`hoa đào`) and pale yellow apricot (`hoa mai`) blossom petals.
    - `HALLOWEEN`: Slow upward-floating warm orange & mystic purple glowing motes.
  - `WINTER_XMAS` visual accents:
    - Top frost strip (`fixed top-0 inset-x-0 h-16 bg-gradient-to-b from-sky-200/15 to-transparent pointer-events-none z-30`).
    - Gliding Santa Claus & antlered reindeer sleigh SVG silhouette under the top navbar edge (`@keyframes dva-santa-flight`, `22s` cycle, `transform: translate3d(...)`, `pointer-events-none`).
    - Bottom-left Mikasa V200W Christmas tree (`fixed bottom-20 left-3 sm:bottom-4 sm:left-4 z-40 pointer-events-none`) with dismissible `×` button (`pointer-events-auto`) and `Merry Christmas` frosted glass pill (`bg-white/[0.05] backdrop-blur-md border border-sky-200/20 rounded-full px-3.5 py-1.5 text-xs font-medium text-sky-100`).
- **App Integration (`src/App.tsx`)**:
  - Mount a route-guarded `<PublicSeasonalGuard />` that reads `useSystemStatus().seasonalTheme` and renders `<SeasonalOverlay theme={seasonalTheme} />` strictly on non-dashboard routes (`!isDashboardPath(pathname)`).
- **CSS (`src/index.css`)**:
  - Add `@keyframes dva-santa-flight` + reduced-motion disable rule.

## 6. Verification
- Run `npx prisma db push && npx prisma generate`.
- Run `npx tsc --noEmit` and `npm run build`.
- Verify live in browser on Desktop (`1280px`) and Mobile (`375px`): SUPERADMIN toggle in Admin Dashboard → inspect `/` and `/admin/dashboard`, confirm click/scroll safety, and verify all visual elements.
