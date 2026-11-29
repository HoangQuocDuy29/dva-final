# Feature Specification: Tournament Hard Delete & Cloudinary Asset Purge

**Feature ID**: `018-tournament-hard-delete-purge`  
**Status**: Implementing  
**Date**: 2026-11-30

---

## 1. Overview & Objectives

When `SUPERADMIN` deletes a tournament (e.g., cancelled or draft invitational events), the system must permanently purge **all** child records in PostgreSQL AND delete **all** tournament-scoped images uploaded to Cloudinary, leaving zero orphaned database rows or orphan cloud assets — while strictly protecting shared club assets and official `Player` squad profiles.

---

## 2. Requirements

### 2.1 Database Cascade Integrity (`prisma/schema.prisma`)
- Verified across all child models referencing `Tournament`:
  - `TournamentTeam.tournament`: `onDelete: Cascade`
  - `TournamentPlayer.tournament` & `.team`: `onDelete: Cascade`
  - `TournamentMatch.tournament`: `onDelete: Cascade`
  - `TournamentOfficial.tournament`: `onDelete: Cascade`
  - `TournamentCheckIn.tournament`: `onDelete: Cascade`
- Squad Roster protection verified:
  - `TournamentCheckIn.player`: `onDelete: SetNull` (deleting a tournament or check-in never deletes or alters official `Player` records).
  - `TournamentPlayer.linkedPlayerId`: plain nullable string without cascade back to `Player`.

### 2.2 Safe Cloudinary Asset Purge (`server/modules/content/content.service.ts` & `server/modules/tournaments/tournaments.service.ts`)
- Zero external libraries: uses native Node `crypto` SHA-1 signing + `fetch` against Cloudinary REST API `POST https://api.cloudinary.com/v1_1/<cloudName>/image/destroy` (`invalidate=true`).
- Collects all image URLs associated with the deleted tournament:
  - `bannerUrl`, `rulesPosterUrl`, `timelinePosterUrl`
  - `teams[].logoUrl`, `officials[].avatarUrl`, `players[].avatarUrl`
  - `podiumOverride?.firstLogo`, `secondLogo`, `thirdLogo`
- **Strict Safety Filter**:
  - Only purges URLs hosted on `res.cloudinary.com` whose extracted `public_id` strictly starts with **`dva_club/tournaments/`** (never touches `dva_club/players/`, `dva_club/news/`, `dva_club/courts/`, `dva_club/store/`, `dva_club/venues/`, or root default club assets).
  - Also skips any URL still referenced by another active tournament in PostgreSQL.
- **Fault Isolation**:
  - Validates tournament existence and `HOSTED` PAID-revenue guard BEFORE deleting.
  - Deletes `Tournament` in PostgreSQL (atomic cascade), then purges collected Cloudinary `public_id`s via `Promise.allSettled` with 6s per-request timeout. Network/API errors or missing local Cloudinary credentials log warnings without ever blocking DB deletion.

### 2.3 Spatial Glassmorphism Confirm Delete Modal (`TournamentsTab.tsx`)
- Replace browser `window.confirm()` with a Spatial Glass `.dva-glass-modal` confirmation dialog displaying:
  - Target tournament name & status/mode badges.
  - Exact counts of data to be permanently deleted: teams, matches, check-in applications (`checkInsCount`), and uploaded Cloudinary tournament assets.
  - Explicit irreversibility warning + clear reassurance that official club Squad `Player` profiles are untouched.
  - Red confirmation CTA **`Xóa Vĩnh Viễn Giải Đấu`** with active loading state (`Đang dọn Cloud & Database...`).
