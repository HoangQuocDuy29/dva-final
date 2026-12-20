# Feature Specification: Apple-Style Motion System & Seamless Home Upgrade

**Feature Branch**: `026-apple-style-motion`
**Created**: 2026-12-20
**Status**: Implemented

## 1. Purpose & Goals
Deliver a cohesive, GPU-optimized Apple-style motion language and seamless dark visual flow across **DVA Volleyball Club** (`dva-volleyball-hanoi.com`):
1. **Seamless Ambient Backdrop**: Single fixed dark canvas (`#07090F`) behind public pages with 3 soft mesh glows (Crimson top-left, Burnt Orange mid-right, Slate/Navy bottom) transitioning smoothly into the Footer without hard section border cuts.
2. **Floating Pill Navbar Scroll Reaction**: Smooth pill state intensification past `scrollY > 40` (`bg-[#0B0E14]/80 border-white/[0.14] shadow-[0_8px_32px_rgba(0,0,0,0.45)]`) retaining single-layer `backdrop-blur-md`.
3. **Infinite Marquee with Edge Fading Mask**: Positioned immediately below the Home Hero, continuously looping club achievements, squads, and court venue (`32s linear infinite`, pause on hover, CSS mask fade at 12%/88%).
4. **Scroll Reveal (Fade + Rise) & Staggered Cards (`src/components/ui/Reveal.tsx`)**: Single `IntersectionObserver` primitive (`threshold: 0.12`, `rootMargin: 0px 0px -40px 0px`, `cubic-bezier(0.22, 1, 0.36, 1)`, `700ms`, stagger `delay` capped at `280ms`, `unobserve` after first reveal). Applied to Home sections (`Squad`, `Indoor Courts`, `News`), Tournaments, Shop, Players, Policies, Training & Scrimmage, and Admin Bento cards.
5. **Magnetic / Spotlight Hover (Desktop Only)**: Lightweight cursor-tracking radial glow (`rgba(249,115,22,0.12)`) via `--mx`/`--my` CSS vars gated to `@media (hover: hover) and (pointer: fine)`, paired with `hover:-translate-y-1` lift and `group-hover:scale-[1.03]` image zoom on `BTL Thong Tin court`, Tournaments, and Shop product cards.
6. **Scroll-Linked Progress Bar & Number Counter**:
   - Top `2px` GPU `scaleX` scroll progress indicator fixed at viewport top with `{ passive: true }` scroll listener.
   - `AnimatedNumber` using `requestAnimationFrame` + `IntersectionObserver` (`~900ms`, ease-out cubic) on Home KPI stats and Admin Overview (3 executive KPI cards + 8 accordion revenue/ops metrics when expanded).

## 2. Constraints & Non-Functional Requirements
- **Zero New Dependencies & Zero Schema Change**: Pure Tailwind CSS + native browser APIs (`IntersectionObserver`, `requestAnimationFrame`); `prisma/schema.prisma` untouched.
- **Anti-Bloat Budget**: Net code addition across `src/` strictly `<= +180` lines.
- **GPU Single-Layer**: Animate only `transform` and `opacity`; zero nested `backdrop-blur` inside cards/sections; full `prefers-reduced-motion: reduce` compliance.
