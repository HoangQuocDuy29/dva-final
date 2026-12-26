# Implementation Plan: Expanded Athlete Invite-Link Registration Form

## 1. Schema, Types & RBAC Privacy
- `prisma/schema.prisma`: Add nullable `dateOfBirth String?`, `level String?`, `weight Float?`, `blockTouch Float?`, `instagram String?` on `TournamentPlayer`.
- `src/types/index.ts`: Add `TournamentPlayerLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'VARSITY'` and optional `dateOfBirth`, `level`, `weight`, `instagram` to `TournamentPlayer`.
- `server/middlewares/rbac.middleware.ts`: Add `'dateOfBirth'`, `'emergencyContactPhone'` to `SENSITIVE_FIELD_KEYS`.
- `server/config/prisma.ts`: Update `toTournamentPlayerDto(p, includeSensitive)` to expose `level`, `weight`, `blockTouch`, `instagram` (cleaned) publicly and restrict `dateOfBirth`, `birthYear`, `phone`, `email`, `guardianName`, `guardianPhone` strictly to `includeSensitive === true` (`SUPERADMIN`).

## 2. Backend Validation & Services
- `server/utils/schemas.ts`: Expand `TOURNAMENT_PLAYER_JOIN_SCHEMA` to accept `dateOfBirth` (`D`), optional legacy `birthYear`, `nationality` / `countryCode`, `emergencyContactPhone` / `guardianPhone`, and optional `level`, `heightCm` / `height`, `weightKg` / `weight`, `spikeReachCm` / `spikeTouch`, `blockReachCm` / `blockTouch`, `instagram` (trimmed, up to 100 chars). Also allow optional `level`, `weight`, `blockTouch`, `instagram` in `TOURNAMENT_PLAYER_SCHEMA`.
- `server/modules/tournaments/tournaments.routes.ts`: Validate required fields on `POST /tournaments/:slugOrId/join` (requiring `dateOfBirth` or `birthYear`, and `emergencyContactPhone` or `guardianPhone`), and pass `isSuperAdmin(req.user)` to `createTournamentPlayer` / `updateTournamentPlayer`.
- `server/modules/tournaments/tournaments.service.ts`: Derive `birthYear` from `dateOfBirth` in `submitPublicPlayerJoin`, enforce `minBirthYear`, persist all required & optional fields (trimming `instagram`), and ensure `createTournamentPlayer` / `updateTournamentPlayer` respect `includeSensitive`.

## 3. Frontend UI (`src/`)
- `src/services/api.ts`: Update `submitPlayerJoin` payload type with `dateOfBirth`, `nationality`, `emergencyContactPhone`, and optional `level`, `heightCm`, `weightKg`, `spikeReachCm`, `blockReachCm`, `instagram`.
- `src/components/tournaments/TournamentPlayerJoinView.tsx`: Split form cleanly into Section 1 (Required fields, mobile-friendly `dateOfBirth` picker + `CountrySelect` + private contact/emergency box) and Section 2 (`Thông tin thể hình & MXH (Không bắt buộc / Optional)`), ensuring optional blanks never block submit, plus waiver & `TermsConsentCheckbox`.
- `src/components/tournaments/TeamRosterDrawer.tsx`: Display public `instagram` handle (if provided) alongside `fullName`, `nationality` flag + code, `schoolName`, `position`, `jerseyNumber`, `gender`, and `height`; never display `dateOfBirth`, `phone`, `email`, or `emergencyContactPhone`.
- `src/pages/admin/components/tournaments/TeamsFeesPanel.tsx`: Show submitted `dateOfBirth` (for `SUPERADMIN`), `level`, `weight`, `blockTouch`, and `instagram` in the Admin Roster Modal.

## 4. Sync & Verification
- Sync `ARCHITECTURE.md`, push schema (`npx prisma db push && npx prisma generate`), run `npx tsc --noEmit && npm run build`, verify backend privacy (Public / `ADMIN` / `REF` / `SUPERADMIN`) and browser E2E.
