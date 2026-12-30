# Plan 036 — Tournament Join Logo & Mobile UX, `Teams & Rosters`, `Net Height` + Rules, and `Bracket & Format Info`

## Architecture & File Changes
1. **Database & Backend (`prisma/schema.prisma`, `server/`):**
   - `prisma/schema.prisma`: Add nullable `netHeight String?` to `model Tournament`; apply additively via `npx prisma generate` and `npm run prisma:push` (`prisma db push`).
   - `server/utils/schemas.ts`: Add `netHeight: S(160)` to `TOURNAMENT_SCHEMA`.
   - `server/modules/tournaments/tournaments.service.ts`:
     - Include `logoUrl: team.logoUrl ?? null` in `getPublicTeamJoinInfo()` response (keeping `inviteCode` strictly absent from public list/detail endpoints).
     - Persist `netHeight` in `createTournament()` and allow clearing to `null` in `updateTournament()`.
   - `server/config/prisma.ts`: Map `netHeight` in `toTournamentDto()`.
2. **Types, API Client & Shared Format Helpers (`src/types/index.ts`, `src/services/api.ts`, `src/shared/tournaments.ts`, `src/locales/{en,vi}/tournaments.json`):**
   - Add `netHeight?: string | null` to `Tournament` and `logoUrl?: string | null` to `tournamentService.getTeamJoinInfo()`.
   - Add pure `describeTournamentSetFormat()` helper in `src/shared/tournaments.ts` to derive set count, target points, FIVB points summary, and `win by 2` rule for `BO3`, `BO2`, `BO1_25`, `BO1_31`, and custom formats.
   - Add `tabs.teams` (`Teams & Rosters`) to `en` and `vi` tournament locales.
3. **Frontend Views & Admin Modal:**
   - `src/App.tsx` & `src/pages/TournamentsPage.tsx`: Preserve scroll when toggling `/bracket` sub-tabs, convert tournament sub-nav tabs to a smooth 1-row horizontal scroll (`flex-nowrap overflow-x-auto no-scrollbar`), register `'teams'` sub-view (`TournamentTeamsRostersView`), and pass `stageParam={stage}` to `TournamentBracketView`.
   - `src/components/tournaments/TournamentPlayerJoinView.tsx` & `src/components/common/SeasonalOverlay.tsx`: Render `team.logoUrl` (`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/15 bg-white/[0.05] shadow-lg`) with initials/shield fallback, optimize mobile (`375px–430px`) padding, `min-w-0` single-column inputs, and `min-h-[44px]` buttons, and restrict floating Christmas tree to `xl+` viewports (`hidden xl:flex`) so it never overlaps forms.
   - `src/components/tournaments/TournamentTeamsRostersView.tsx` (new lazy-loaded sub-module) & `TournamentOverviewView.tsx`: Render participating team cards with inline public-only squad rosters (zero PII, zero `?team=` links, graceful empty state for legacy tournaments) plus a subtle `"View All Rosters →"` link from Overview without altering existing drawer behavior.
   - `src/pages/admin/components/tournaments/TournamentFormModal.tsx` & `src/components/tournaments/TournamentRulesAndOfficialsView.tsx`: Add optional `Độ cao lưới (Net Height)` input in Admin Create/Edit Tournament; render prominent `Net Height` card when present and add the 2 mandatory bilingual (VI/EN) rules (Numbered Jerseys & Injury/Medical Waiver) on `Rules & Regulations`.
   - `src/components/tournaments/TournamentBracketView.tsx`: Add `Live Standings & Bracket` / `Bracket & Format Info` sub-tabs (`/tournaments/:slug/bracket/format`) with dynamic Group Stage & Knockout Stage timeline cards.
4. **Verification & Documentation:**
   - Update `ARCHITECTURE.md` living context map.
   - Run `npx tsc --noEmit` (0 errors) and `npm run build`, and verify live desktop & mobile (`375px–430px`) rendering.
