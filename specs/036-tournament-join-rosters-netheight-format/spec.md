# Spec 036 — Tournament Join Team Logo & Mobile UX, `Teams & Rosters` Module, `Net Height` + Mandatory Rules, and `Bracket & Format Info`

## Goal
Upgrade `/tournaments` across public views and Admin tournament configuration with **100% backward compatibility** for all existing/legacy tournaments, **Zero New Dependencies**, strict **privacy protection** (never exposing `?team=` invite codes or athlete PII on public views), and Dark Mode Spatial Glassmorphism (`bg-white/[0.03] border border-white/[0.08] rounded-2xl`):

1. **Team Logo on Athlete Registration (`/tournaments/:slug/join?team=...`):**
   - Return `team.logoUrl` from `GET /api/tournaments/:slugOrId/join?team=...`.
   - Render the team's real logo (`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/15 bg-white/[0.05] shadow-lg`) beside the `TEAM CODE` badge and `Join Team: {teamName}` title, with a clean monogram/shield fallback when `logoUrl` is empty or fails to load.
2. **Mobile (`375px–430px`) UX Optimization on `/tournaments/:slug/join?team=...` & Tournament Sub-Nav:**
   - Convert the tournament sub-navigation tabs bar on `TournamentsPage` to a smooth single-row horizontal scroll (`flex flex-nowrap overflow-x-auto no-scrollbar`) so mobile viewports are not consumed by a multi-row grid.
   - Optimize `TournamentPlayerJoinView` mobile spacing (`p-4 sm:p-6`), single-column stacking (`grid-cols-1 sm:grid-cols-2 gap-3.5`) with `min-w-0 max-w-full` date/text inputs, `min-h-[44px]` touch targets on `Male`/`Female` toggles and submit buttons, and ensure the seasonal Christmas tree widget never overlaps form content on mobile/narrow screens (`hidden xl:flex`).
3. **Dedicated `Teams & Rosters` Sub-Module (`/tournaments/:slug/teams`):**
   - Add a `Teams & Rosters` tab on the tournament navigation bar alongside `Overview & Podium`, `Live Bracket & Standings`, `Match Schedule & Results`, `Rules & Regulations`, and `Officials & Referees` without altering `Overview` or `TeamRosterDrawer`.
   - Display participating teams in a clean glass card grid (`Logo`, `Team Name`, `Pool`, `X / Max Athletes`) with inline public squad rosters (`Avatar / #Jersey`, `Full Name`, `Position`, Captain `C` badge, public metadata) and zero sensitive fields (no phone, email, DOB, birth year, guardian info, or private `?team=` invite links).
   - Degrade gracefully for legacy tournaments or teams with 0 athletes (`"Đang cập nhật danh sách VĐV · Squad roster pending update"`).
4. **Optional `Net Height` (`Độ cao lưới`) Config + Mandatory Bilingual Rules:**
   - Add nullable `netHeight String?` to `Tournament` in Prisma (`prisma db push`), backend `TOURNAMENT_SCHEMA`, tournament create/update service, and `toTournamentDto`.
   - Add optional `Độ cao lưới (Net Height)` input in Admin `Create / Edit Tournament` (`TournamentFormModal.tsx`).
   - On Public `Rules & Regulations`, render a prominent `Net Height` specification card at the top when `netHeight` is configured (hidden cleanly when null/empty), plus 2 mandatory bilingual (VI / EN) regulations: **Numbered Match Jersey Requirement** and **Injury Liability Waiver & No On-Site Medical Team Notice**.
5. **`Bracket & Format Info` (`Thể Thức Thi Đấu`) Sub-Tab in `Live Bracket & Standings`:**
   - Add a clear sub-tab switcher (`Live Standings & Bracket` | `Bracket & Format Info`, deep-linkable at `/tournaments/:slug/bracket/format`) inside `TournamentBracketView`.
   - Dynamically present **Group Stage** rules (pools, round-robin, sets & points from `groupSetFormat`, FIVB points & 5-step tie-breakers) and **Knockout Stage** timeline cards (QF / SF / 3rd Place / Grand Final sets, points, and `Win by 2` rule from `knockoutSetFormat` & `knockoutFormat`), adapting cleanly when legacy tournaments omit optional fields or use `TOP4_SF`.
