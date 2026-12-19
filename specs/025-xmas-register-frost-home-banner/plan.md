# Implementation Plan: Winter Christmas Visual Upgrade

## 1. Transparent Cutout WebP Assets (`public/images/seasonal/`)
- `public/images/seasonal/xmas-tree-mikasa.webp` (`43 KB`) — Mikasa V200W Christmas tree cutout.
- `public/images/seasonal/xmas-santa-mikasa.webp` (`33 KB`) — Cute waving Santa holding a Mikasa V200W volleyball cutout.
- `public/images/seasonal/xmas-reindeer-mikasa.webp` (`41 KB`) — Cute antlered reindeer with gifts & Mikasa V200W cutout.

## 2. Consolidated Seasonal UI Primitives (`src/components/common/SeasonalOverlay.tsx`)
- `XmasFrostCorners`: 4-corner crystalline frost SVG (`useId()` unique gradients) strictly `pointer-events-none`.
- `XmasMerryTag`: Non-blur icy pill badge with thin snowflake SVG icon.
- `XmasHomeBannerSection`: Translucent single-layer glass card displaying the 3 independent transparent WebP cutouts with floating stars/asterisks, soft depth shadow, festive greeting, and `Book Court` / `View Tournaments` CTAs.

## 3. Page Integrations
- **`src/pages/MemberRegisterPage.tsx`** & **`src/components/auth/AuthModal.tsx`**: Keep original `dva-glass-panel` glass untouched; conditionally apply icy border/glow, `<XmasFrostCorners />`, and `<XmasMerryTag />` when `seasonalTheme === 'WINTER_XMAS'`.
- **`src/pages/HomePage.tsx`**: Conditionally render `<XmasHomeBannerSection commercePaused={commercePaused} />` directly below Hero when `seasonalTheme === 'WINTER_XMAS'`.

## 4. Verification
- `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
- Browser verification across Desktop (`1280×800`) and Mobile (`375×812`) for both `WINTER_XMAS` and `NONE`.
