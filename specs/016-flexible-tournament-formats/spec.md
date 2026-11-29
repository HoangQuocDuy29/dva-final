# Feature Specification: Flexible Multi-Format Invitational Tournaments & BTC Document Posters

**Feature ID**: `016-flexible-tournament-formats`  
**Status**: Implementing  
**Date**: 2026-11-29

---

## 1. Overview & Business Goals

External invitational tournaments (e.g., *Nippon Friendship Cup*) frequently vary in scale and rules beyond DVA's default 8-team / BO3 / BO1-25 setup—for example: `10 teams`, `1 Set (31 pts)` group stage, `14 players max per squad`, and official BTC regulations & match-schedule posters shared as images.

This feature unlocks flexible tournament configuration without bloating the automatic standings/bracket engine or adding any third-party libraries.

---

## 2. Functional Requirements

### 2.1 Flexible Tournament Scale & Set Formats
- **Remove hardcoded 8-team cap UI**: Allow `maxTeams` to be configured flexibly between `4` and `32` (`10`, `12`, `16`, `24`, etc.) in `TournamentFormModal.tsx` and update dynamic display labels across public/admin views.
- **Add `1 Set (31 pts)` (`BO1_31`) & Custom Format Text**:
  - Support `BO1_31` (`1 Set · 31 điểm, cách biệt 2 điểm`) as a built-in option in both `Group Format` and `Knockout Format` alongside `BO3`, `BO2`, and `BO1_25`.
  - Support a `CUSTOM` option allowing Superadmin to enter a short free-text format description (up to 60 characters, e.g., `"1 Set 21 pts"`, `"Set 3 chạm 15"`) for special external BTC rules without complicating automatic scoring.
  - Standings & match score helpers (`src/shared/tournaments.ts`, `tournaments.service.ts`) handle `BO1_31` with a 31-point win-by-2 target (single set) while safely falling back for custom free-text formats.
- **Max Squad Size (`maxSquadSize`)**:
  - Add `Tournament.maxSquadSize Int @default(14)` (`6..30`).
  - Expose in `TournamentFormModal.tsx`, public tournament overview (`/tournaments/:slug`), public check-in view (`/tournaments/:slug/checkin`), and admin selection panel (`CheckInRosterPanel.tsx`) so athletes and captains clearly see the maximum squad limit (e.g., `Tối đa 14 VĐV / đội`).

### 2.2 BTC Official Document Posters (Rules & Timeline)
- Add 2 optional Cloudinary image URL columns to `Tournament`:
  - `rulesPosterUrl String?` — Official BTC Rules Poster (`Poster Điều Lệ`)
  - `timelinePosterUrl String?` — Official BTC Schedule / Timeline Poster (`Bảng Timeline Lịch Đấu`)
- In `TournamentFormModal.tsx`, allow Superadmin to upload (via existing `uploadToCloudinary` to `dva_club/tournaments/posters`) or paste URLs for up to 2 posters with instant thumbnail preview and one-click clear.
- Render both posters cleanly via a lightweight zero-dependency component (`TournamentDocsGallery.tsx`) with click-to-zoom full-screen lightbox (Esc / backdrop click to close, open-original link) on:
  - Public tournament detail (`/tournaments/:slug` and `/tournaments/:slug/rules`)
  - Public invitational check-in page (`/tournaments/:slug/checkin`)

---

## 3. Non-Functional Requirements
- **Zero Bloat / Zero New Libraries**: Reuses existing Cloudinary helper, Tailwind CSS, and Lucide icons.
- **GPU Budget**: Keep `backdrop-blur` layers `<= 2` per screen; thumbnails and gallery cards use solid surfaces with zero per-card `backdrop-blur`.
- **Schema Safety**: Additive-only Prisma update synced strictly via `npm run prisma:push` (no `--accept-data-loss`).
