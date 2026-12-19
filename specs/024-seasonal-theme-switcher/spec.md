# Feature Specification: Seasonal Theme Switcher (1-Click Public Holiday Decorations)

**Feature Branch**: `024-seasonal-theme-switcher`
**Created**: 2026-12-19
**Status**: Approved for Implementation

## 1. Purpose & Goals
1. **1-Click Seasonal Theme Switcher (SUPERADMIN Only)**:
   - Provide a 4-option quick selector (`NONE` | `WINTER_XMAS` | `TET_LUNAR` | `HALLOWEEN`) inside the existing **Commerce Pause** accordion in **Admin Dashboard → Overview & Analytics**.
   - Persist `seasonalTheme` in PostgreSQL `AppConfig` (`@default("NONE")`) so `SUPERADMIN` can enable/disable seasonal decorations across all public routes without code changes.
   - Keep `/admin` and `/dashboard` completely clean and free of seasonal visual effects.
2. **Signature DVA Volleyball Club Christmas Theme (`WINTER_XMAS`)**:
   - **Falling Snow & Top Frost Edge**: Smooth diagonal falling snow on HTML5 `<canvas>` (multi-size crisp & soft flakes, opacity `0.25–0.75`) plus a delicate fixed top frost gradient strip (`bg-gradient-to-b from-sky-200/15 to-transparent h-16 pointer-events-none`).
   - **Mikasa V200W Christmas Tree**: Realistic snow-dusted evergreen tree decorated with warm golden lights and **Mikasa V200W (blue–yellow) volleyball ornaments**, placed neatly in the bottom-left corner (`fixed bottom-4 left-4 z-40`, mobile `bottom-20 left-3` scaled down) with a subtle `×` collapse button so visitors can hide it anytime.
   - **`Merry Christmas` Frosted Glass Pill**: Rendered cleanly alongside/beneath the tree using single-layer GPU glass (`bg-white/[0.05] backdrop-blur-md border border-sky-200/20 rounded-full px-3.5 py-1.5 text-xs font-medium text-sky-100`).
   - **Santa Claus & Antlered Reindeer Sleigh**: Subtle silhouette gliding smoothly across the upper sky every `18–25s` via pure CSS `@keyframes` (`transform: translate3d(...)`), `pointer-events-none`, low-glare opacity so text remains crisp and readable.
3. **Additional Seasonal Themes**:
   - **`TET_LUNAR`**: Soft pink peach blossom and pale yellow apricot blossom petals drifting slowly down via `<canvas>`.
   - **`HALLOWEEN`**: Warm orange and purple glowing ember motes drifting gently via `<canvas>`.
   - **`NONE`**: Renders `null` (0% CPU/GPU/DOM overhead).

## 2. Constraints & Non-Functional Requirements
- **Zero New Dependencies**: Pure React, HTML5 `<canvas>`, CSS `@keyframes`, Tailwind CSS, and static optimized WebP/SVG assets.
- **Minimal Additive Schema Change**: Add 1 field `seasonalTheme String @default("NONE")` to existing `AppConfig`, synced via `npx prisma db push` + `npx prisma generate`.
- **Single-Component Architecture**: All seasonal rendering logic consolidated in a single component `src/components/common/SeasonalOverlay.tsx`.
- **Interaction Safety & 60fps GPU Discipline**:
  - Full-viewport overlay layers strictly use `pointer-events-none` (only the tiny `×` dismiss button on the corner tree uses `pointer-events-auto`).
  - Particle cap strictly `<= 35` on Desktop and `<= 16` on Mobile (`< 640px`).
  - Pauses animation when tab is hidden (`document.hidden`) and respects `prefers-reduced-motion`.
  - Never mounted or executed inside `/admin` or `/dashboard`.

## 3. Acceptance Criteria
- `GET /api/system/status` returns `seasonalTheme` (`'NONE' | 'WINTER_XMAS' | 'TET_LUNAR' | 'HALLOWEEN'`).
- `PATCH /api/admin/system/commerce-mode` (restricted to `SUPERADMIN`) validates and persists `seasonalTheme` without clobbering `commercePaused` settings.
- In Admin Dashboard (`Overview & Analytics` → `Commerce Pause` accordion), `SUPERADMIN` sees 4 seasonal pills and can switch themes in 1 click.
- On `http://localhost:5173/` (Desktop `1280px` & Mobile `375px`) with `WINTER_XMAS` enabled:
  - Falling snow + top frost border are visible.
  - Bottom-left Mikasa V200W Christmas tree + `Merry Christmas` glass pill + working `×` dismiss button render cleanly without overlapping mobile navigation or BackToTop button.
  - Santa Claus & antlered reindeer sleigh glide smoothly across the upper sky.
  - Clicking links/buttons and scrolling work uninterrupted; `/admin/dashboard` shows zero seasonal overlay.
- `npx tsc --noEmit` exits with 0 errors and `npm run build` succeeds.
