# Implementation Plan — Spec 028: Host Tournament A–Z (DVA Hosted Jan 2027)

## Architecture Guardrails
- **Backward Compatibility:** Black Cat (27/12/2026) and existing `PARTICIPATING` / `TournamentCheckIn` flows remain untouched. All schema edits are 100% additive (nullable columns, default values, new enum value, new model).
- **Zero New Dependencies:** Use built-in `resend.batch.send` (`resend@^6.35`), HTML5 `<datalist>`, native `@media print`, existing Tailwind/glass tokens.
- **GPU Single-Layer Glassmorphism:** Never nest `backdrop-blur` inside another `backdrop-blur`.
- **PII Defense-in-Depth:** Only `SUPERADMIN` receives `phone`, `email`, `captainPhone`, `captainEmail`, `guardianName`, `guardianPhone`, `birthYear`, and financial fields (`entryFee*`, `paidAt`, `transferContent`, `internalExpenseNote`). `ADMIN`, `REF`, and Public APIs receive sanitized DTOs.
- **Public UI English-First (Constitution I):** All public tournament pages/modals/drawers render 100% in English.

---

## Phase Breakdown

### P0 — RBAC Fix (ADMIN) & Referee Role (`REF`)
- **Schema:** Add `REF` to `enum UserRole` in `prisma/schema.prisma`.
- **Backend Auth & RBAC:**
  - `server/middlewares/rbac.middleware.ts`:
    - Add `requireTournamentOps = requireRole(['SUPERADMIN', 'ADMIN'])`
    - Add `requireTournamentScorer = requireRole(['SUPERADMIN', 'ADMIN', 'REF'])`
    - Add `guardianPhone`, `guardianName`, `birthYear` to `SENSITIVE_FIELD_KEYS` (stripped for non-SUPERADMIN).
  - `server/middlewares/auth.middleware.ts`:
    - Add `REF_ALLOWED_RULES` (only `PATCH /tournaments/:id/matches/:matchId/score` and `PATCH /admin/tournaments/matches/:matchId`, plus public `GET /tournaments*`).
    - Expand `ADMIN_ALLOWED_RULES` with non-destructive tournament operations:
      - `PATCH /tournaments/:id/roster-lock`, `PATCH /tournaments/:id/registration`
      - `POST/PUT /tournaments/:id/teams`, `PUT /tournaments/:id/teams/:teamId`, `POST /tournaments/:id/teams/:teamId/verify-roster`
      - `POST/PUT /tournaments/:id/players`, `PUT /tournaments/:id/players/:playerId`
      - `POST/PUT/PATCH /tournaments/:id/officials*`, `PATCH /admin/tournaments/officials/:officialId`
      - `POST /tournaments/:id/matches`, `PATCH /tournaments/:id/matches/:matchId/score`, `PATCH /admin/tournaments/matches/:matchId`
      - `POST /admin/tournaments/:id/generate-schedule`, `seed-quarterfinals`, `seed-semifinals`, `seed-finals`
      - `PUT /tournaments/:id/dream-team`
    - Explicitly keep `DELETE`, `/admin/tournaments/finance-summary`, `POST/PUT /tournaments`, and `/admin/tournaments/*/checkins*` SUPERADMIN-only.
  - `server/modules/tournaments/tournaments.routes.ts` & `tournaments.service.ts`:
    - Swap `requireSuperAdmin` → `requireTournamentOps` on operational routes; swap match scoring `PATCH` → `requireTournamentScorer`.
    - In `updateTournamentTeam`: if caller is NOT `SUPERADMIN`, silently ignore financial fields (`paymentStatus`, `entryFeeAmount`, `paidAt`, `transferContent`) and contact fields (`captainPhone`, `captainEmail`) so ADMIN cannot touch money/PII.
    - In `updateTournamentMatchScore`: if caller is `REF`, restrict mutable fields to scoring & match-day fields (`setScores`, `status`, `mvpPlayerId`, `officialId`, `assistantOfficialIds`, `mainRefereeName`, `lineJudgeNames`, `notes`), blocking court/team/schedule tampering.
    - In `GET /tournaments` and `GET /tournaments/:slugOrId`: `includeContacts = isSuperAdmin(req.user)` (already true), plus ensure `birthYear` is stripped for non-SUPERADMIN (already stripped on public, verify for ADMIN/REF too).
  - `server/modules/auth/auth.service.ts` & `server/utils/schemas.ts`: Add `'REF'` to `MANAGED_ROLES` and type unions so SUPERADMIN can create/assign `REF` accounts.
- **Frontend Admin Hub:**
  - `src/types/index.ts`: Add `'REF'` to `UserRole` and `ManagedUserRole` / `MANAGED_USER_ROLES`.
  - `src/pages/admin/constants.ts`: Add `REF_NAV_GROUP` (single tab `TOURNAMENTS` labeled "Live Scoring"), `USER_ROLE_BADGE.REF`, `ROLE_DESCRIPTIONS.REF`, update `getVisibleNavGroups()`.
  - `src/pages/admin/AdminDashboardPage.tsx`, `AdminDashboardContext.tsx`, `useAdminData.ts`: Allow `REF` in `HUB_ALLOWED_ROLES`, lock `REF` to `TOURNAMENTS` tab, load only `TOURNAMENTS` scope for `REF`.
  - `src/pages/admin/tabs/TournamentsTab.tsx`:
    - `isRef = currentUser.role === 'REF'`.
    - For `REF`: render ONLY the tournament selector + `CourtsideMatchesPanel` in `refMode` (no KPI cards, no Create/Edit/Delete, no Teams/Awards/Officials sub-tabs).
    - For `ADMIN`: unlock operational actions (teams/roster approval, matches, officials, awards, roster lock), keep financial KPIs, Create/Edit/Delete tournament, and VietQR/fee editing hidden (`isSuperAdmin` only).
  - `src/pages/admin/components/tournaments/CourtsideMatchesPanel.tsx`:
    - Support `refMode?: boolean` and `canManageStructure?: boolean` (create/delete match, change court/time/teams).
    - Persist selected court filter (`Court A` / `Court B`) in `localStorage` for REF convenience.
  - `src/pages/admin/tabs/UsersTab.tsx`: Add `REF` group/filter so SUPERADMIN can manage referee accounts cleanly.
- **Verification:** `npx prisma generate`, `npx tsc --noEmit`, `npm run build`.

### P1 — Captain Team Creation, 8-Team Limit, Waitlist & Invite Code
- **Schema:** `TournamentTeam` + `schoolName`, `inviteCode @unique`, `teamStatus @default("PENDING")`.
- **Backend:**
  - Allow captain registration with `players` optional (step 1: reserve team slot with `name`, `schoolName`, `shortName` 3–4 chars, captain info).
  - Count non-cancelled active teams (`teamStatus IN ['PENDING', 'APPROVED']`); if `>= maxTeams`, auto-assign `teamStatus = 'WAITLIST'` (and return waitlist status clearly).
  - Generate unique `inviteCode` (e.g. `BIS1` or `SHORT+2DIGITS`) when team is approved (`verifyTeamRoster` or `approveTeam` endpoint) and allow admin to approve entire team when paid + min players met (or when approving team slot to unlock player self-join).
- **Frontend:**
  - Update `CaptainRegisterModal.tsx` (English public UI): add School Name, 3–4 char abbreviation, make roster optional ("Reserve Team Slot & Get Invite Link" vs adding players now), show Waitlist banner if 8/8 full.
  - Update `TeamsFeesPanel.tsx`: show `schoolName`, `teamStatus` badge (`PENDING` / `APPROVED` / `WAITLIST` / `REJECTED`), `inviteCode` + Copy Invite Link button (`/tournaments/:slug/join?team=CODE`), "Approve Entire Team" button.

### P2 — Athlete Self-Registration (`/tournaments/:slug/join?team=CODE`) & Roster Approval
- **Schema:** `Tournament` + `minBirthYear`; `TournamentPlayer` + `schoolName`, `phone`, `email`, `countryCode`, `guardianName`, `guardianPhone`, `waiverAcceptedAt`, `replacedPlayerId`.
- **Backend:**
  - Public `GET /tournaments/:slug/join?team=CODE` (returns tournament eligibility info + pre-selected team, zero PII).
  - Public `POST /tournaments/:slug/join` (validates `inviteCode`, roster not locked, `maxSquadSize`, `minBirthYear` if set, `waiverAccepted === true`, unique jersey per team; no photo required; sets `eligibilityStatus = 'PENDING_CHECK'`).
  - Admin/Superadmin `PUT /tournaments/:id/players/:playerId` supports `APPROVED`/`VERIFIED`, `RESERVE`, `REJECTED` (and `PENDING_CHECK`).
  - Strictly strip `phone`, `email`, `guardianName`, `guardianPhone`, `birthYear` from all public and non-SUPERADMIN responses; expose `schoolName` and `countryCode` publicly.
- **Frontend:**
  - New page/view routed at `/tournaments/:slug/join` (`TournamentPlayerJoinPage.tsx` or integrated in `TournamentsPage.tsx`): English-only public form with pre-locked team, full name, birth year, school, country (`CountrySelect`), position, jersey #, phone/Zalo, email, parent/guardian emergency phone, health/waiver checkbox, optional marketing opt-in checkbox (wired in P5).
  - Update `TeamRosterDrawer.tsx`: display `schoolName` and `countryCode` flag pill, strictly NO `birthYear`/phone/email.
  - Update `TeamsFeesPanel.tsx`: 3-state approval buttons (`Approved` / `Reserve` / `Rejected`) per athlete; show PII columns (`phone`, `email`, `guardianPhone`, `birthYear`) ONLY when `isSuperAdmin`.

### P3 — Live Scoring Enhancements (MVP, Referee Combobox, `updatedBy`, Current/Up Next)
- **Schema:** `TournamentMatch` + `mvpPlayerId`, `mainRefereeName`, `lineJudgeNames String[]`, `updatedById`, `updatedByName`.
- **Backend:** Save `updatedById = req.user.id`, `updatedByName = req.user.fullName`, `mvpPlayerId`, `mainRefereeName`, `lineJudgeNames` in `updateTournamentMatchScore`. Validate `mvpPlayerId` belongs to either `homeTeamId` or `awayTeamId`.
- **Frontend:**
  - `CourtsideMatchesPanel.tsx`:
    - Match MVP `<select>` filtered strictly to players of `homeTeam` and `awayTeam`.
    - Main Referee & Line Judges inputs using `<datalist>` populated from `tournament.officials` (fast pick or free-type).
    - Show `Last updated by <updatedByName>` audit badge on match cards/drawer.
  - `TournamentScheduleView.tsx`: Add "Now Playing / Up Next" live strip for `Court A` and `Court B`.

### P4 — Operational Email System (`resend.batch.send` + Separate Template Module)
- **Backend:**
  - Create `server/utils/email/tournamentOps.templates.ts` (keep `email.service.ts` lean).
  - Add `sendBatchEmails()` helper using `resend.batch.send` in chunks of 100.
  - 5 templates: (1) Athlete Approved (personalized team, jersey, position), (2) Schedule & Pools (links to `/bracket`, `/schedule`, BTL Thong Tin venue/gate images, 30-min early arrival + Student ID reminder), (3) Elimination Thank-You (optional photo album URL), (4) Podium Top 1–2–3 Congratulations + DVA scrimmage invite, (5) Captain Notice (fees/draw/roster lock/emergency).
  - SUPERADMIN-only endpoint `POST /admin/tournaments/:id/emails/send-ops` to dispatch by target audience (captains, approved players, specific team, podium teams).
- **Frontend:** Add "Operational Emails" modal/panel in `TournamentsTab.tsx` (SUPERADMIN only).

### P5 — Independent Marketing / Newsletter System (Decree 91/2020 Compliant)
- **Schema:** New model `MarketingSubscriber` (`id`, `email @unique`, `fullName`, `source`, `isSubscribed`, `unsubscribeToken @unique`, `unsubscribedAt`, `createdAt`).
- **Backend:**
  - New module `server/modules/marketing/marketing.routes.ts` & `marketing.service.ts` + `server/utils/email/marketing.templates.ts`.
  - Public opt-in capture (checkbox in athlete join form / standalone subscribe endpoint) — never auto-enrolls tournament registrants without explicit opt-in.
  - Public `GET /api/marketing/unsubscribe?token=...` (one-click unsubscribe + `List-Unsubscribe` header).
  - SUPERADMIN-only `GET /api/admin/marketing/subscribers` & `POST /api/admin/marketing/send` (uses `resend.batch.send` chunked 100, appends unsubscribe footer).
- **Frontend:**
  - Public `/unsubscribe` confirmation page.
  - SUPERADMIN Newsletter composer modal in Dashboard (Tournaments or Overview/System).

### P6 — 5 Real-World Hosting Standards
- **Schema:** `Tournament` + `matchSlotMinutes @default(50)`, `bufferMinutes @default(10)`, `rosterLockAt`.
- **Backend & Shared:**
  - `src/shared/tournaments.ts`: Update `computePoolStandings()` tie-breaker strictly to: **Wins → Set Diff (`setsWon - setsLost`) → Point Diff (`pointsFor - pointsAgainst`) → Head-to-Head** (removing FIVB points step).
  - Update `buildGroupStage12MatchPlan()` to use configurable `matchSlotMinutes + bufferMinutes` (5–10 min buffer).
  - Support `Late Substitution` flag (`replacedPlayerId`) allowing SUPERADMIN/ADMIN to swap an injured player even after `isRosterLocked`.
- **Frontend:**
  - Update `PoolStandingsTable.tsx` & `TournamentRulesAndOfficialsView.tsx` to display the exact tie-breaker rule, eligibility/Student ID requirement, waiver, and late-sub policy.
  - Add `@media print` stylesheet/button on `TournamentScheduleView.tsx` for offline paper backup.
