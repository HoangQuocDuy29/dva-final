# Feature Specification: Copy Lineup Poster (1080×1350px Pure HTML5 Canvas)

**Feature Branch**: `027-copy-lineup-poster`
**Created**: 2026-12-21
**Status**: In Progress

## 1. Purpose & Goals
Enable `SUPERADMIN` to generate, copy directly to the clipboard as a crisp `image/png`, or download a **4:5 vertical Facebook-ready Lineup Poster (`1080 × 1350px`)** from selected/approved tournament athletes with a single click—ready to paste into Zalo/Facebook for tournament organizers (e.g., **Women's Black Cats Challenge Cup II-2026**).

## 2. Visual & Functional Requirements
1. **Canvas Spec (2x Retina `2160 × 2700px`, 4:5 Portrait from `1080 × 1350` logical grid)**:
   - `SCALE = 2`, `ctx.scale(2, 2)`, `ctx.imageSmoothingEnabled = true`, `ctx.imageSmoothingQuality = 'high'`, `await document.fonts?.ready`, `canvas.toBlob(resolve, 'image/png', 1.0)`.
   - Single shared `drawPlayerSlot()` looped across `OH → MB → OP → S → L`; `src/utils/generateLineupPoster.ts` strictly `<= 220` lines.
   - **Background**: Deep obsidian `#07090F`, Crimson (`#b91c1c`) top-left radial glow, Burnt Orange (`#ea580c`) bottom-right radial glow, subtle hairline outer frame.
   - **Header (`~220px`)**: DVA Volleyball Club crest (`/logo.webp` or team logo with circular `DVA` badge fallback), eyebrow `OFFICIAL ROSTER • <TOURNAMENT NAME>`, bold team heading (e.g. `DVA WOMEN'S`), and schedule/location subtitle (`DD/MM/YYYY • HH:mm – HH:mm • Location`).
   - **Body (5-Position Lineup `OH → MB → OP → S → L`)**: Grouped by position with adaptive spacing, column count, and font sizing so rosters of 7, 10, 12, or up to 14 athletes always fit cleanly without clipping or bottom overflow. Each athlete card shows a circular avatar (or dark initials fallback) + jersey badge (`#7`), full name, and metadata (`Position • USAV Rank • Country Code`).
   - **Footer (`~70px`)**: `dva-volleyball-hanoi.com • Dynamic Volleyball Attacker`.
2. **Export & Clipboard Utility (`src/utils/generateLineupPoster.ts`)**:
   - Export `renderLineupPosterBlob(tournament, teamName, players, options?) => Promise<Blob>`.
   - Export `copyLineupPosterToClipboard(...)` using `navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])` with automatic PNG file download fallback (`<team-slug>-lineup.png`, e.g. `dva-womens-lineup.png`) when `ClipboardItem` is unsupported or blocked.
   - Export `downloadLineupPosterPng(...)` for direct PNG download.
3. **CORS-Safe Image Loading**:
   - Load remote avatars/logos via CORS-safe `fetch(..., { mode: 'cors' })` → `Blob` → same-origin object URL (or same-origin `/logo.webp`) with timeout and graceful initials/crest fallback so `canvas.toBlob()` never throws `SecurityError: Tainted canvases`.
4. **UI Entry Points (SUPERADMIN Only)**:
   - **Admin Dashboard `?tab=tournaments` → `Teams, Fees & Rosters`**: Compact `Copy Poster` + small `Download` PNG icon button beside `{N} Valid` per team row (and inside the Team Roster modal header).
   - **Admin Dashboard `?tab=tournaments` → `Điểm danh & Đội hình`**: `Copy Poster` + small `Download` PNG button in the action bar next to `Copy Danh Sách BTC`.
   - **Public `/tournaments/:slug/roster` (`Official Roster`)**: Clean English `Copy Poster` + `Download PNG` controls visible exclusively to authenticated `SUPERADMIN`.

## 3. Constraints
- **Zero New Dependencies & Zero Schema Change**: Pure HTML5 `<canvas>` + native Web APIs; `prisma/schema.prisma` untouched.
- **Public UI English-Only**: Public `Official Roster` controls and feedback strictly in English.
- **Quality Gate**: `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
