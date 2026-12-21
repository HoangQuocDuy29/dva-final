# Implementation Plan: Copy Lineup Poster (1080×1350px Pure HTML5 Canvas)

## 1. Pure Canvas Generator (`src/utils/generateLineupPoster.ts`)
- Define flexible `LineupPosterTournament` & `LineupPosterPlayer` input interfaces compatible with `Tournament`, `TournamentPlayer`, `TournamentCheckIn`, and `PublicCheckInAttendee`.
- Implement `loadCanvasImageSafe(url)` using same-origin `Image` loading for local/data URLs and CORS `fetch` + `URL.createObjectURL` with 5s timeout for remote CDN images (Cloudinary) to avoid browser non-CORS cache poisoning and guarantee untainted canvas export.
- Implement `renderLineupPosterBlob(tournament, teamName, players, options?)`:
  - Wait for `document.fonts.ready` (capped at 400ms) for `Outfit` / `Plus Jakarta Sans`.
  - Draw `#07090F` backdrop, Crimson/Burnt-Orange radial gradients, subtle court geometry accent, and rounded hairline frame.
  - Draw `~220px` header (circular crest/logo with `DVA` fallback, `OFFICIAL ROSTER • <TOURNAMENT>`, large auto-fitted `<TEAM NAME>`, schedule + venue line).
  - Group players in `OH → MB → OP → S → L` order; compute dynamic columns (2-col default, 3-col on dense groups if needed) and adaptive card/header heights so 1–14 players fit cleanly in the body frame with balanced vertical centering.
  - Draw circular portrait-cropped avatar (or dark initials circle), jersey `#` badge, captain indicator if applicable, ellipsized full name, and `Position • USAV • CountryCode` metadata.
  - Draw `~70px` footer (`dva-volleyball-hanoi.com • Dynamic Volleyball Attacker`).
  - Export PNG via `canvas.toBlob(..., 'image/png')`.
- Implement `buildLineupPosterFilename(teamName)` (stripping apostrophes so `"DVA WOMEN'S"` → `dva-womens-lineup.png`), `downloadBlobAsPng(blob, filename)`, `copyLineupPosterToClipboard(...)` (with automatic PNG download fallback), and `downloadLineupPosterPng(...)`.

## 2. Additive Check-In Avatar Metadata (Zero Schema Change)
- `src/types/index.ts`: Add optional `avatarUrl?: string | null`, `countryCode?: string | null`, `isCaptain?: boolean` to `TournamentCheckIn`.
- `server/modules/tournaments/tournaments.checkin.service.ts`: Include `player: { select: { avatarUrl: true, countryCode: true, isCaptain: true } }` in `listAdminTournamentCheckIns` and map optional fields in `toAdminCheckInDto`.

## 3. UI Integration
- `src/pages/admin/components/tournaments/TeamsFeesPanel.tsx`: Add compact `Copy Poster` + `Download` PNG buttons beside `{eligiblePlayers} Valid` in each team row (when `!readOnly && eligiblePlayers > 0`) and in the Team Roster modal header.
- `src/pages/admin/components/tournaments/CheckInRosterPanel.tsx`: Add `Copy Poster` + `Download` PNG buttons beside `Copy Danh Sách BTC` using `SELECTED` check-ins and the resolved DVA team name/logo.
- `src/components/tournaments/TournamentOfficialRosterView.tsx`: Show English `Copy Poster` + `Download PNG` buttons in the header bar exclusively when `SUPERADMIN` is signed in and `selected.length > 0`, with transient confirmation feedback.

## 4. Architecture Sync & Verification
- Document the new helper and UI hooks in `ARCHITECTURE.md`.
- Run `npx tsc --noEmit` and `npm run build`.
- Visually inspect a rendered `1080×1350px` PNG (with avatars + missing/broken avatar fallback) and verify Admin `?tab=tournaments` UI in browser.
