# Implementation Plan: 016 Guest Re-book Prefill

## Touched files
1. `src/pages/admin/types.ts` — add `guestModalPrefill: GuestSessionRecord | null` and
   `openGuestModalFromSession(session)` to `AdminDashboardContextValue`.
2. `src/pages/admin/context/AdminDashboardContext.tsx` — state + callbacks;
   `openGuestModal()` clears prefill (blank mode).
3. `src/pages/admin/constants.ts` — `createGuestFormFromSession(record)` helper.
4. `src/pages/admin/components/GuestSessionEmailModal.tsx` — reset form on every open
   (prefill vs default), banner, highlight + autofocus date, glass classes.
5. `src/pages/admin/components/overview/GuestSessionsPanel.tsx` — `MailPlus` row button.

## Tasks
- [x] T1 Context type + state
- [x] T2 Prefill helper
- [x] T3 Modal reset/prefill/banner/highlight + glass migration
- [x] T4 Row action button (no backdrop-blur, single row at 375px)
- [x] T5 `npx tsc --noEmit` + `npm run build`
