# Spec 035 — Training Page `VI | EN`, Modal Scroll Restoration, Drop-in `70k / 150k / 250k` Card & Public Tournament `Entry Fee`

## Constraints
- **Zero Schema Change & Zero New Dependency:** Do not modify `prisma/schema.prisma` or install external packages.
- **Spatial Glassmorphism & Responsive UX:** Maintain Dark Mode + Glassmorphism (`bg-white/[0.03] border border-white/[0.08] rounded-2xl`), responsive across Desktop and Mobile (`375px–430px`) with zero horizontal overflow.
- **Preserve Existing Booking & Deep-Link Flows:** Keep `View Details` → `Book Now` → Form → **VietQR** → Receipt intact, along with `?book=`, `?courseId=`, `?tier=`, `?level=`, and `?lang=vi|en` deep-links.

## Requirements

### 1. Page-Local Language Switcher (`VI | EN`) on `/services/training-scrimmage`
- Add the segmented `VI | EN` (`🇻🇳 Tiếng Việt` / `🇺🇸 English`) language switcher to `TrainingPage` matching `SkillLevelsPage`, `HowToJoinPage`, and `MemberRegisterPage`.
- **Page-local isolation:** Toggling `VI | EN` on `TrainingPage` translates `TrainingPage`, `CourseDetailModal`, and `TrainingRegistrationModal` without changing other pages' language or the public `Navbar` (which remains strictly locked in English).
- Respect `?lang=vi` / `?lang=en` on direct deep-link entry and sync changes via `window.history.replaceState` while preserving all other query parameters.

### 2. Eliminate Scroll Jump on `/services/training-scrimmage` Modals
- **Root Cause 1 (`App.tsx`):** Global `ScrollToTop` previously depended on `[pathname, search]`, causing any `?courseId=` or `?book=` query parameter change to execute `window.scrollTo({ top: 0 })`. Guard `ScrollToTop` to scroll only when `pathname` actually changes.
- **Root Cause 2 (`TrainingPage.tsx` & Modals):**
  - Save `savedScrollYRef.current = window.scrollY` before opening `View Details` or `Book Now` (preserving the original list scroll position across `View Details` → `Book Now`).
  - Scroll internal modal content containers (`modalBodyRef.current?.scrollTo({ top: 0 })`) instead of scrolling `window`.
  - On dismiss (`X`, backdrop click, or `Escape`), close both detail and registration modal states cleanly in a single update, strip `?book=`, `?courseId=`, `?action=`, `?course=`, `?tier=` via `window.history.replaceState` (and sync `setSearchParams` if needed) while preserving `?lang=`, and restore `window.scrollY` inside a double `requestAnimationFrame`.

### 3. Update Drop-in Card (`70k / 150k / 250k`) on `/information/how-to-join`
- Replace all `300k / 300.000đ / 300,000 VND` drop-in references with `250k / 250.000đ / 250,000 VND` (`70k • 150k • 250k / buổi`).
- Link each tier accurately to its live package on `/services/training-scrimmage`:
  - **`70k` (`70.000đ / buổi`):** `Open Scrimmage Matchplay (Senior)` and `Open Scrimmage Matchplay (Junior)`.
  - **`150k` (`150.000đ / buổi`):** `Scrimmage + Fixed Position`.
  - **`250k` (`250.000đ / buổi`):** `Scrimmage + Position + Captain Care`.
- Add a responsive **3-tier utility comparison matrix/cards (`70k` vs `150k` vs `250k`)** reflecting real package inclusions, optimized for `375px–430px` mobile without horizontal overflow.
- Collapse the Drop-in card by default (`isDropInExpanded = false`), always showing the badge (`KHÔNG CẦN GIA NHẬP CLB CHÍNH THỨC`), price pill (`70k • 150k • 250k / buổi`), title, description, and glass toggle button (`Xem thêm ▾` / `Thu gọn ▴`), while smoothly expanding the 21-player cap & refund notice, captain contacts (`0768 299 329` — Quốc Duy, `@_nathan.hq_` — Nathan Hoang), 3-tier comparison table, and quick-book links.

### 4. Fix Public `Entry Fee` Display (`Free Entry` Bug) on `/tournaments`
- **Root Cause (`server/config/prisma.ts`):** `toTournamentDto` previously set `entryFeePerTeam: 0` on `HOSTED` tournaments whenever `includeSensitive` was `false` (any non-`SUPERADMIN` or unauthenticated visitor), causing `TournamentOverviewView` and `CaptainRegisterModal` to display `Free Entry` instead of `2,000,000 VND`.
- Always serialize `entryFeePerTeam: Math.max(0, Number(t.entryFeePerTeam) || 0)` publicly while keeping all sensitive financial/PII fields (`entryFeeAmount` collected per team, `transferContent`, `paidAt`, `internalExpenseNote`, captain/player/official phones & emails) strictly gated behind `SUPERADMIN`.
- Bump frontend SWR tournament cache storage prefix (`v1` → `v2`) so existing browser tabs immediately hydrate the accurate `entryFeePerTeam`, and render `Free Entry` strictly when `Number(tournament.entryFeePerTeam) === 0`.
