# Feature Specification: Winter Christmas Visual Upgrade (Frosted Register Card & Transparent Cutout Home Banner)

**Feature Branch**: `025-xmas-register-frost-home-banner`
**Created**: 2026-12-19
**Status**: Implemented

## 1. Purpose & Goals
Extend the `WINTER_XMAS` seasonal theme (`seasonalTheme === 'WINTER_XMAS'`) with two cohesive DVA Volleyball Club visual centerpieces on public pages:
1. **Frosted Register & Login Cards (`/register`, `/login`)**:
   - Preserve 100% of the original transparent Spatial Glassmorphism (`dva-glass-panel`) without any opaque background image.
   - Add 4-corner crystalline frost SVG/radial-gradient overlays (`XmasFrostCorners`, `pointer-events-none`) with icy sky tones (`#bae6fd` / `#7dd3fc`), icy rim border (`border-sky-200/30 shadow-[0_0_28px_rgba(125,211,252,0.14)]`), and a subtle `Merry Christmas` snowflake tag (`XmasMerryTag`).
2. **HomePage Transparent Cutout Christmas Section (`HomePage`)**:
   - Single-layer translucent glass card (`rounded-3xl bg-white/[0.025] backdrop-blur-md border border-sky-200/20`) placed cleanly in the body right below the Hero so the dark canvas and ambient orange/cherry mesh remain visible behind all subjects.
   - Composed of 3 separate transparent WebP cutouts arranged with staggered spatial depth, floating stars/snowflakes, and grounded soft shadow:
     - `/images/seasonal/xmas-santa-mikasa.webp`: Cute waving Santa holding a Mikasa V200W volleyball.
     - `/images/seasonal/xmas-tree-mikasa.webp`: Lush snow-frosted Christmas tree decorated with Mikasa V200W volleyball ornaments.
     - `/images/seasonal/xmas-reindeer-mikasa.webp`: Cute antlered reindeer with scarf, gift boxes, and a Mikasa V200W volleyball with red bow.
   - Includes `Seasonal Special • Winter 2026` pill, **`Merry Christmas`** heading, `AND HAPPY NEW YEAR · DVA VOLLEYBALL CLUB` tagline, festive Hanoi volleyball greeting, and glassmorphic `Book Court` (respecting `commercePaused`) & `View Tournaments` CTAs.

## 2. Constraints & Non-Functional Requirements
- **Zero New Dependencies & Zero Schema Change**: Reuses `useSystemStatus().seasonalTheme === 'WINTER_XMAS'`.
- **Single-Layer GPU Glassmorphism**: Zero nested `backdrop-blur` inside Register/Login cards or the Christmas Home section.
- **Interaction Safety**: All frost corners and decorative stars/snowflakes use `pointer-events-none`.
- **Safe Asset Fallbacks**: Each cutout `<img>` uses `onError` graceful hide so broken image icons never appear.
- **Strict Theme Isolation**: Only rendered when `seasonalTheme === 'WINTER_XMAS'`; switching to `NONE`, `TET_LUNAR`, or `HALLOWEEN` restores default UI with 0% render cost.
