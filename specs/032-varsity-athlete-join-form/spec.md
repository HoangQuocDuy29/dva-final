# Feature Specification: Expanded Athlete Invite-Link Registration Form (`DVA VARSITY 2027`)

**Feature Branch**: `032-varsity-athlete-join-form`
**Created**: 2026-12-26
**Status**: In Progress

## 1. Purpose & Goals
Expand the public athlete self-registration form (`/tournaments/:slug/join?team=...`) to capture a full athlete profile for **`DVA VARSITY 2027`** while clearly separating **Required** vs. **Optional** fields for fast mobile entry and strictly protecting private PII (`dateOfBirth`, `phone`, `email`, `emergencyContactPhone`) from Public, `ADMIN`, and `REF` roles.

## 2. Form Structure & Data Fields
1. **Required Fields**:
   - `fullName`, `gender` (`MALE` | `FEMALE`), `dateOfBirth` (`YYYY-MM-DD`, auto-derives `birthYear` for `minBirthYear` checks), `schoolName`, `nationality` / `countryCode` (reusing `CountrySelect`), `phone`, `email`, `position` (`OH` | `MB` | `OP` | `S` | `L`), `jerseyNumber` (`0–99`), `emergencyContactPhone` / `guardianPhone`, Health & Liability Waiver, and mandatory `TermsConsentCheckbox`.
2. **Optional Fields (`Thông tin thể hình & MXH (Không bắt buộc / Optional)` — Never Blocks Submit)**:
   - `level` (`Beginner` | `Intermediate` | `Advanced` | `Varsity`)
   - `heightCm` (cm), `weightKg` (kg), `spikeReachCm` (cm), `blockReachCm` (cm)
   - `instagram` (`@handle` for photo/highlight tagging)

## 3. Schema & Privacy Requirements (Additive-Only)
- Add nullable columns to `TournamentPlayer` in `prisma/schema.prisma`: `dateOfBirth String?`, `level String?`, `weight Float?`, `blockTouch Float?`, `instagram String?`.
- **Strict PII Stripping**: `toTournamentPlayerDto` MUST include `dateOfBirth`, `birthYear`, `phone`, `email`, `guardianName`, `guardianPhone` ONLY when `includeSensitive === true` (`SUPERADMIN` only); strip them for Public, `ADMIN`, and `REF` (including on `POST/PUT /tournaments/:id/players`).
- **Public `TeamRosterDrawer`**: Render only `fullName`, `nationality` (flag + code), `schoolName`, `position`, `jerseyNumber`, `gender`, `height` (if present), and `instagram` (if present). Never render `dateOfBirth`, `phone`, `email`, or `emergencyContactPhone`.

## 4. Quality Gate
- `npx prisma db push` + `npx prisma generate`, `npx tsc --noEmit` (0 errors), `npm run build` succeed.
