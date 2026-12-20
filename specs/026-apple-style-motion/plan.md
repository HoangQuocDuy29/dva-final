# Implementation Plan: Apple-Style Motion System & Seamless Home Upgrade

## 1. CSS Primitives (`src/index.css`)
- Set `#07090F` body canvas fallback.
- Add `@keyframes dva-marquee` (`translateX(-50%)`, `32s linear infinite`, pause on hover).
- Add desktop-only `.dva-spotlight` radial-gradient glow (`rgba(249,115,22,0.12)`) gated by `@media (hover: hover) and (pointer: fine)`.
- Extend `@media (prefers-reduced-motion: reduce)` to disable marquee and spotlight motion.

## 2. Shared Motion Module (`src/components/ui/Reveal.tsx`)
- `Reveal`: One-shot `IntersectionObserver` (`threshold: 0.12`, `rootMargin: '0px 0px -40px 0px'`) with `opacity`/`translateY`, `cubic-bezier(0.22,1,0.36,1)`, `duration-700`, `delay` (clamped `<= 280ms`), instant reveal under reduced motion.
- `ScrollProgressBar`: Fixed `h-[2px]` top gradient bar updating `transform: scaleX(progress)` via rAF + passive scroll listener.
- `AnimatedNumber`: `IntersectionObserver` + `requestAnimationFrame` (`900ms`, ease-out cubic) counter supporting `active` gating (for collapsed accordions), padding, suffixes, and custom formatting.
- `onSpotlightMove`: Zero-rerender pointer coordinate updater setting `--mx`/`--my` CSS variables on desktop devices.

## 3. Global Shell & HomePage
- `src/App.tsx`: Upgrade global ambient layer to single `fixed inset-0 -z-10 bg-[#07090F]` with Crimson, Burnt Orange, and Slate/Navy glows; mount `ScrollProgressBar` on public routes.
- `src/components/layout/Navbar.tsx`: Raise `isScrolled` threshold to `40px` and apply `bg-[#0B0E14]/80 border-white/[0.14] shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md`.
- `src/components/layout/Footer.tsx`: Replace hard top border with soft gradient hairline divider.
- `src/pages/HomePage.tsx`: Remove local Hero blur blobs and hard section cuts; add Infinite Marquee below Hero; apply `AnimatedNumber` to KPI stats, `Reveal` + stagger to Squad/Courts/News sections, and Spotlight Hover to `BTL Thong Tin court` cards.

## 4. Subpages & Admin Overview
- `src/pages/ShopPage.tsx`: Apply `Reveal` + Spotlight Hover + `scale-[1.03]` on `ShopProductCard`.
- `src/components/tournaments/TournamentOverviewView.tsx`: Apply `Reveal` + Spotlight Hover + `scale-[1.03]` on Tournament overview/podium/team cards.
- `src/pages/PlayersPage.tsx`, `src/pages/TrainingPage.tsx`, `src/components/layout/LegalPolicyLayout.tsx`, `src/pages/admin/components/spatial/SpatialBentoGrid.tsx`: Apply `Reveal` & staggered cards.
- `src/pages/admin/components/spatial/SpatialKpiRow.tsx`, `src/pages/admin/tabs/OverviewTab.tsx`, `src/pages/admin/components/overview/RevenueKpiCards.tsx`: Render `AnimatedNumber` on 3 top KPIs and 8 accordion KPI cards (`active={isKpiGridOpen}`).

## 5. Verification
- Verify net source diff `<= +180` lines, `npx tsc --noEmit` (0 errors), and `npm run build`.
- Browser test `http://localhost:5173/` (Desktop `1280px` & Mobile `375px`) and `http://localhost:5173/admin/dashboard`.
