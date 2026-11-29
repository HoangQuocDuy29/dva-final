# Implementation Plan: Tournament Hard Delete & Cloudinary Asset Purge (`018-tournament-hard-delete-purge`)

## 1. Cloudinary Purge Utility (`server/modules/content/content.service.ts`)
- Add `extractSafeTournamentCloudinaryPublicId(rawUrl: string): string | null`:
  - Validates `https://res.cloudinary.com/.../upload/...`.
  - Strips transformation & version (`v\d+`) segments, strips file extension.
  - Strictly enforces `publicId.startsWith('dva_club/tournaments/')` and rejects `..` traversal.
- Add `purgeCloudinaryImagesByPublicIds(publicIds: string[])`:
  - Deduplicates `public_id`s.
  - If `env.cloudinary` is not configured, logs warning and returns `{ attempted, purged: 0, failed: 0, skipped: true }`.
  - Otherwise signs `invalidate=true&public_id=<id>&timestamp=<ts><apiSecret>` with SHA-1 and calls `POST https://api.cloudinary.com/v1_1/${cloudName}/image/destroy` via `Promise.allSettled` (6s timeout per asset).

## 2. Tournament Service & DTO (`server/modules/tournaments/tournaments.service.ts`, `server/config/prisma.ts`)
- Add `_count: { select: { checkIns: true } }` to `TOURNAMENT_FULL_INCLUDE`.
- Expose `checkInsCount` on `toTournamentDto` & `Tournament` interface (`src/types/index.ts`).
- Upgrade `deleteTournament(id)`:
  - Fetch full tournament asset URLs (`bannerUrl`, `rulesPosterUrl`, `timelinePosterUrl`, `podiumOverride`, `teams[].logoUrl`, `officials[].avatarUrl`, `players[].avatarUrl`) + child counts (`_count`).
  - Keep existing `HOSTED` PAID revenue protection intact.
  - Exclude any URL referenced by another tournament (`id != deletedId`).
  - Delete `Tournament` in PostgreSQL (atomic cascade across all 5 child tables).
  - Run `purgeCloudinaryImagesByPublicIds(safePublicIds)` safely (`Promise.allSettled`).
  - Return `{ success: true, deleted: { teams, matches, players, checkIns, officials }, cloudinary }`.

## 3. Frontend API & Glass Delete Confirm Modal (`src/services/api.ts`, `src/pages/admin/tabs/TournamentsTab.tsx`)
- Type `tournamentService.deleteTournament` return value (`TournamentDeleteResult`).
- Replace `window.confirm` in `TournamentsTab.tsx` with Spatial Glassmorphism Confirm Modal (`.dva-glass-modal`) showing exact team/match/check-in/image counts, irreversibility warning, Squad safety reassurance, and loading state on **`Xóa Vĩnh Viễn Giải Đấu`**.

## 4. Verification & Documentation
- Update `ARCHITECTURE.md`.
- Run automated E2E verification:
  1. Unit-test `extractSafeTournamentCloudinaryPublicId` (allows `dva_club/tournaments/...` with/without transformations, blocks `dva_club/players/...`, blocks root defaults, blocks external URLs).
  2. Live DB test: create draft tournament with banner + rulesPoster + timelinePoster + 1 Squad `TournamentCheckIn` → call `deleteTournament` → assert 0 rows remain in `tournaments`, `tournament_check_ins`, `tournament_teams`, `tournament_matches` AND assert the Squad `Player` record still exists untouched!
- Run `npx tsc --noEmit` (0 errors) and `npm run build` (clean).
