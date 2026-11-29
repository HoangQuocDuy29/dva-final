# Implementation Plan: Flexible Multi-Format Invitational Tournaments (`016-flexible-tournament-formats`)

## 1. Database Layer (`prisma/schema.prisma`)
- Add 3 additive-only fields to `Tournament`:
  - `maxSquadSize Int @default(14)`
  - `rulesPosterUrl String?`
  - `timelinePosterUrl String?`
- Sync via `npm run prisma:push` and regenerate client via `npx prisma generate`.

## 2. Backend Layer
1. **`server/utils/schemas.ts`**:
   - Extend `TOURNAMENT_SET_FORMATS = ['BO3', 'BO2', 'BO1_25', 'BO1_31'] as const`.
   - Add `FLEXIBLE_SET_FORMAT: Rule` allowing presets or short custom text (`2..60` chars) on `TOURNAMENT_SCHEMA`, `TOURNAMENT_MATCH_SCHEMA`, and `TOURNAMENT_MATCH_SCORE_SCHEMA`.
   - Add `maxSquadSize: I(6, 30)`, `rulesPosterUrl: U`, `timelinePosterUrl: U` to `TOURNAMENT_SCHEMA`.
2. **`server/config/prisma.ts`**:
   - Map `maxSquadSize`, `rulesPosterUrl`, `timelinePosterUrl` in `toTournamentDto`.
3. **`server/modules/tournaments/tournaments.service.ts`**:
   - Persist `maxSquadSize`, `rulesPosterUrl`, `timelinePosterUrl` in `createTournament` and `updateTournament` (including explicit clear to `null` when empty string/null sent in `rawBody`).
   - Support `BO1_31` (31-point win-by-2 single set) alongside `BO1_25` in `updateTournamentMatchScore`.
4. **`server/modules/tournaments/tournaments.checkin.service.ts`**:
   - Include `maxSquadSize`, `rulesPosterUrl`, `timelinePosterUrl`, `groupSetFormat`, `knockoutSetFormat`, `maxTeams` in `getPublicTournamentCheckIn`.

## 3. Shared Helpers, Types & Locales
1. **`src/types/index.ts`**:
   - Widen `TournamentSetFormat` to `'BO3' | 'BO2' | 'BO1_25' | 'BO1_31' | (string & {})`.
   - Add `maxSquadSize`, `rulesPosterUrl?`, `timelinePosterUrl?` to `Tournament` and `TournamentCheckInPublicResponse['tournament']`.
2. **`src/shared/tournaments.ts`**:
   - Add `PRESET_TOURNAMENT_SET_FORMATS`, `isSingleSetFormat`, `formatTournamentSetFormatLabel`.
   - Update `getSetTargetPoints`, `computeSetTotals`, and `computePoolStandings` to handle `BO1_31` (target 31 pts) and custom free-text formats cleanly.
3. **`src/locales/{vi,en}/tournaments.json`**:
   - Add `bo1_31Desc`, `fivbBo1_31Lines`, and dynamic `maxTeams` interpolation for `ctaFull`.

## 4. Frontend UI
1. **`src/components/tournaments/TournamentDocsGallery.tsx` (New)**:
   - Lightweight zero-dependency gallery + click-to-zoom lightbox for `Poster Điều Lệ` & `Bảng Timeline Lịch Đấu`.
2. **`src/pages/admin/components/tournaments/TournamentFormModal.tsx`**:
   - Update `Max Teams` (`min={4} max={32}`), add `Max Squad Size` (`min={6} max={30}`, default `14`).
   - Add `BO1_31` (`1 Set 31 pts`) + `CUSTOM` free-text input for `Group Format` and `Knockout Format`.
   - Add 2-slot Cloudinary upload section for `Poster Điều Lệ` & `Bảng Timeline Lịch Đấu` with preview & clear.
3. **`src/components/tournaments/TournamentOverviewView.tsx` & `TournamentRulesAndOfficialsView.tsx`**:
   - Format pills use `formatTournamentSetFormatLabel`, display `maxTeams` & `maxSquadSize`, and render `<TournamentDocsGallery />`.
4. **`src/components/tournaments/TournamentCheckInView.tsx` & `src/pages/admin/components/tournaments/CheckInRosterPanel.tsx`**:
   - Show `Tối đa ${maxSquadSize} VĐV/đội`, tournament format/team scale pill, and render `<TournamentDocsGallery />` on public check-in page.

## 5. Verification & Documentation
- Update `ARCHITECTURE.md`.
- Run automated backend persistence verification for **`NIPPON FRIENDSHIP CUP`** (`maxTeams=10`, `groupSetFormat="BO1_31"`, `maxSquadSize=14`, `rulesPosterUrl`, `timelinePosterUrl`) and clean up the synthetic test row.
- Run `npx tsc --noEmit` (0 errors) and `npm run build` (clean).
