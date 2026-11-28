# Feature Specification: Persist & Pre-fill Guest Height/Weight

**Feature ID**: `018-guest-height-weight-prefill`
**Status**: Implemented (requires `npm run prisma:push`)
**Date**: 2026-11-28

## Root cause
`GuestSession` (Prisma) had no `height`/`weight` columns. The modal sent them, the
backend only forwarded them to the Resend email and never persisted them, so
`GET /admin/guest-sessions` could never return them and the re-book modal (spec 016)
showed placeholders `180` / `72`.

## Changes
| Layer | File | Change |
|---|---|---|
| DB | `prisma/schema.prisma` | `height Float?`, `weight Float?` on `GuestSession` (nullable, additive) |
| API create | `server/modules/bookings/bookings.service.ts` | persist `height`/`weight` (empty/≤0 → `null`) |
| API list/DTO | `server/config/prisma.ts` `toGuestSessionDto` | return `height`/`weight` (list uses `findMany` without `select`, so no field is dropped) |
| Types | `src/types/index.ts` `GuestSessionRecord` | `height?`, `weight?` |
| Prefill | `src/pages/admin/constants.ts` `createGuestFormFromSession` | `height ?? heightCm ?? ''`, `weight ?? weightKg ?? ''` as string; also copies `notes` and `courtAddress` |

Validation (`GUEST_SESSION_CREATE_SCHEMA`) already accepts `height` 80–250 and `weight` 20–220.

## Rollout
1. `npm run prisma:push` (adds 2 nullable columns; no data loss) **before** deploying the server.
2. Deploy. Records created before this change have no stored metrics → those fields stay blank once;
   after re-sending with metrics filled in, every later re-book is fully pre-filled.

## Tasks
- [x] T1 Schema columns
- [x] T2 Persist on create + DTO
- [x] T3 Frontend type + prefill mapping
- [x] T4 `npx tsc --noEmit`, `npm run build`
- [x] T5 `npm run prisma:push` on Supabase (done 2026-11-28)
