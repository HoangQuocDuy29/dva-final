# Feature Specification: Mixed Gender Tournament Support (`DVA VARSITY 2027`)

**Feature Branch**: `031-mixed-gender-tournament`
**Created**: 2026-12-26
**Status**: In Progress

## 1. Purpose & Goals
Support **Mixed Gender** tournaments (such as **`DVA VARSITY 2027`**, Jan 24, 2027, 09:00–20:30, requiring at least 1 female athlete per team, including Libero) without breaking any existing `ALL` / `FEMALE` / `MALE` tournaments.

## 2. Schema & Backend Requirements (Strictly Additive)
1. **Prisma Schema (`prisma/schema.prisma`)**:
   - Add `minFemalePerTeam Int @default(0)` to `Tournament` (defaults to `0` so legacy tournaments are unaffected; support `'MIXED'` in `genderRestriction` alongside `'ALL' | 'FEMALE' | 'MALE'`).
   - Add nullable `gender String?` (`"MALE" | "FEMALE" | null`) to `TournamentPlayer`.
2. **Backend Validation, Services & DTOs**:
   - Require `gender` (`'MALE' | 'FEMALE'`) on public invite-link self-registration (`POST /api/tournaments/:slugOrId/join`, `TOURNAMENT_PLAYER_JOIN_SCHEMA`), allow optional `gender` on admin player create/update (`TOURNAMENT_PLAYER_SCHEMA`), and copy `Player.gender` when importing a DVA squad.
   - Expose `genderRestriction` (`'ALL' | 'MIXED' | 'FEMALE' | 'MALE'`), `minFemalePerTeam`, and `TournamentPlayer.gender` in DTOs (`toTournamentDto`, `toTournamentPlayerDto`, and `getPublicTeamJoinInfo`).
   - Treat `MIXED` like `ALL` in single-gender check-in filters (`TournamentCheckIn`).

## 3. Frontend UI Requirements
1. **Athlete Self-Registration via Invite Link (`TournamentPlayerJoinView.tsx`)**:
   - Add mandatory `Gender` (`MALE` | `FEMALE`) selector with clear validation before submit.
   - Show Mixed tournament rule badge when `minFemalePerTeam >= 1` or `genderRestriction === 'MIXED'`.
2. **Female Eligibility Badge (Admin Dashboard & Public Team Drawer)**:
   - Shared helper computes `requiredFemales = max(minFemalePerTeam, genderRestriction === 'MIXED' ? 1 : 0)` and `femaleCount` across non-rejected athletes.
   - When `requiredFemales > 0`, show status badge per team on both `TeamsFeesPanel.tsx` (team row + Roster Modal) and `TeamRosterDrawer.tsx`:
     - `femaleCount < requiredFemales` → amber/orange badge: **`Thiếu {n} Nữ / Needs {n} Female`** (e.g. `Thiếu 1 Nữ / Needs 1 Female`).
     - `femaleCount >= requiredFemales` → green badge: **`Đủ ĐK Nữ ({x} Nữ)`**.
3. **Mixed Team Approval Guard (`TeamsFeesPanel.tsx`)**:
   - When `SUPERADMIN` or `ADMIN` clicks **`Approve Team`** / **`Approve All Pending`** on a Mixed tournament team with `femaleCount < requiredFemales` (e.g. `0` females), display a confirmation warning before proceeding.
4. **Admin Tournament & Roster Configuration (`TournamentFormModal.tsx`, `TeamsFeesPanel.tsx`)**:
   - Add `MIXED` option and `Min Female / Team` (`minFemalePerTeam`) input in `TournamentFormModal.tsx`.
   - Allow setting/editing `gender` on athletes in `TeamsFeesPanel.tsx`.

## 4. Quality Gate
- Synchronize schema via `npx prisma db push` + `npx prisma generate`.
- `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
