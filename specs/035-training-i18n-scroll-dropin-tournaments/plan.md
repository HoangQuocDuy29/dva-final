# Plan 035 — Training `VI | EN`, Scroll Restoration, Drop-in `70k / 150k / 250k` & Public Tournament `Entry Fee`

## Architecture & File Changes (Zero Schema Change, Zero New Dependency)

1. **`src/App.tsx`**
   - Update `ScrollToTop` to depend on `[pathname]` and ignore query-only (`location.search`) changes on the same pathname (while retaining the `/tournaments/:slug/schedule/:stage` sub-route guard).

2. **`src/pages/TrainingPage.tsx`, `src/components/training/CourseDetailModal.tsx`, `src/components/training/TrainingRegistrationModal.tsx`**
   - Add page-scoped `lang` (`'vi' | 'en'`) initialized via `getInitialLang('vi')`, synced from `?lang=` on deep-link arrival and updated via `setAppLanguage` (`window.history.replaceState`) without mutating global i18n or `Navbar`.
   - Provide bilingual (`VI` / `EN`) copy and course/coach display localization helpers (translating UI labels, price units, schedules, and known package/coach strings while preserving custom DB strings and canonical registration/sheet payloads).
   - Add `savedScrollYRef = useRef<number | null>(null)` on `TrainingPage`, internal `modalBodyRef` scroll reset inside `CourseDetailModal` and `TrainingRegistrationModal` (plus `Escape` close support on `TrainingRegistrationModal`), clean state + URL param reset (`?book=`, `?courseId=`, `?action=`, `?course=`, `?tier=`) preserving `?lang=`, and double-`requestAnimationFrame` `window.scrollTo({ top: targetY, behavior: 'instant' })` restoration.
   - Strengthen `matchCourse` / `matchByTier` to resolve `70000` (Senior/Junior), `150000` (`Fixed Position`), and `250000` (`Captain Care` / `Coaching Care`) reliably across seed IDs, slugs, and custom DB UUIDs.

3. **`src/pages/HowToJoinPage.tsx`**
   - Update all Drop-in tier references from `300k` (`300.000đ`) to `250k` (`250.000đ`) with pill `70k • 150k • 250k / buổi`.
   - Wire exact deep-links for `70k` (`Open Scrimmage Matchplay (Senior)` & `Open Scrimmage Matchplay (Junior)`), `150k` (`Scrimmage + Fixed Position`), and `250k` (`Scrimmage + Position + Captain Care`), preserving active `?lang=` when present.
   - Add `isDropInExpanded` (default `false`) with glass toggle button (`Xem thêm ▾` / `Thu gọn ▴`) and smooth CSS grid height transition (`grid-rows-[0fr]` → `grid-rows-[1fr]`), housing the 21-player waitlist/refund callout, captain contacts, responsive 3-tier comparison matrix/cards, and level-based quick-book cards.

4. **`server/config/prisma.ts`, `src/services/api.ts`, `src/components/tournaments/TournamentOverviewView.tsx`, `src/components/tournaments/CaptainRegisterModal.tsx`**
   - Serialize `entryFeePerTeam: Math.max(0, Number(t.entryFeePerTeam) || 0)` in `toTournamentDto` for all users (guests, staff, and `SUPERADMIN`) without exposing any team revenue or athlete/captain PII.
   - Bump `tournamentsCache` and `tournamentDetailCache` storage keys (`v1` → `v2`) in `src/services/api.ts` and ensure frontend views display `Free Entry` strictly when `Number(tournament.entryFeePerTeam) === 0`.
