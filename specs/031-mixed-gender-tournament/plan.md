# Implementation Plan: Mixed Gender Tournament Support

## 1. Schema & Shared Contracts
- `prisma/schema.prisma`: Add `Tournament.minFemalePerTeam Int @default(0)` and `TournamentPlayer.gender String?`.
- `src/types/index.ts`: Extend `TournamentGenderRestriction` with `'MIXED'`, add `minFemalePerTeam?: number` to `Tournament`, and add `gender?: PlayerGender | null` to `TournamentPlayer`.
- `src/shared/tournaments.ts`: Export `getRequiredFemalesPerTeam(tournament)` and `countEligibleFemalePlayers(players)`.

## 2. Backend (`server/`)
- `server/utils/schemas.ts`: Allow `'MIXED'` in `TOURNAMENT_SCHEMA.genderRestriction`, add `minFemalePerTeam: I(0, 14)`, require `gender: E(GENDERS)` in `TOURNAMENT_PLAYER_JOIN_SCHEMA`, and add `gender: OPTIONAL_GENDER` to `TOURNAMENT_PLAYER_SCHEMA` & `REGISTRATION_PLAYERS_RULE`.
- `server/config/prisma.ts`: Map `gender` in `toTournamentPlayerDto` and `minFemalePerTeam` + `'MIXED'` `genderRestriction` in `toTournamentDto`.
- `server/modules/tournaments/tournaments.routes.ts`: Add `'gender'` to `required` fields in `POST /tournaments/:slugOrId/join`.
- `server/modules/tournaments/tournaments.service.ts`: Persist `gender` in `submitPublicPlayerJoin`, `createTournamentPlayer`, `updateTournamentPlayer`, and DVA squad imports; persist `minFemalePerTeam` & `'MIXED'` in `createTournament` / `updateTournament`; include `genderRestriction`, `minFemalePerTeam`, `femalePlayersCount` in `getPublicTeamJoinInfo`.
- `server/modules/tournaments/tournaments.checkin.service.ts`: Preserve `MIXED` as open to both genders in check-in filtering.

## 3. Frontend (`src/`)
- `src/services/api.ts`: Add `gender` to `submitPlayerJoin`, `addPlayer`, `updatePlayer`, and `minFemalePerTeam` / `genderRestriction` to `getTeamJoinInfo` & tournament payloads.
- `src/components/tournaments/TournamentPlayerJoinView.tsx`: Add mandatory `Gender` (`MALE` | `FEMALE`) selector + Mixed tournament info pill.
- `src/components/tournaments/TeamRosterDrawer.tsx`: Show Mixed Female status badge (`Thiếu 1 Nữ / Needs 1 Female` or `Đủ ĐK Nữ (x Nữ)`) and per-athlete gender pill.
- `src/pages/admin/components/tournaments/TournamentFormModal.tsx`: Add `MIXED` option and `Min Female / Team` input (auto-defaults to `1` when `MIXED` is selected).
- `src/pages/admin/components/tournaments/TeamsFeesPanel.tsx`: Show Female status badge on team rows & Roster Modal, add `gender` selector to Add/Edit athlete forms, and require confirmation warning before approving a Mixed team with insufficient female players (`Approve Team` & `Approve All Pending`).
- `src/components/tournaments/TournamentCheckInView.tsx`: Treat `MIXED` like `ALL` so both Male & Female squad players remain visible.

## 4. Sync & Verification
- Update `ARCHITECTURE.md`.
- Run `npx prisma db push && npx prisma generate`, `npx tsc --noEmit`, `npm run build`, backend validation tests, and browser E2E verification.
