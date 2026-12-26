# Implementation Plan: Pre-Filled Court Booking Share Link

## 1. `src/pages/CourtBookingPage.tsx`
- Read query parameters on mount: `paramCourt` (`court` | `courtId`), `paramSubCourt` (`subCourt` | `sub`, normalizing `Court A/B` → `Sân A/B`), `paramDate` (`date`, validated `YYYY-MM-DD >= todayStr`), `paramTime` (`slots` | `time`), and `paramAutoScroll` (`autoScroll === '1'`).
- Initialize `selectedCourtId`, `selectedSubCourt`, and `bookingDate` directly from query params to prevent extra API round-trips and preserve the single-fetch `courtsLoadedRef` optimization.
- Track `realtimeLoadedKey` (`${selectedCourtId}|${bookingDate}`) inside `fetchRealtimeStatus` once live bookings + closed slots resolve.
- Run a one-shot hydration `useEffect` (guarded by `prefillDoneRef`) once `selectedCourt` and `realtimeLoadedKey` match: parse `paramTime` via `parseSlotLabel`, verify `getSlotStatus(slot) === 'AVAILABLE'`, auto-select + show ready banner + scroll to `contactSectionRef` (when `autoScroll=1`), or display a clear unavailable-slot notice without selecting.
- Add `handleCopyBookingLink` (using `navigator.clipboard.writeText` with textarea fallback) and render the **`Copy Link gửi khách`** / **`Đã copy link!`** button in `Order Summary & Checkout` whenever `selectedSlotObj` is selected.

## 2. Sync & Verification
- Update `ARCHITECTURE.md` with the pre-filled booking URL contract.
- Verify `git diff --stat src/pages/CourtBookingPage.tsx` is `≤ +70` net lines, `npx tsc --noEmit` has 0 errors, and `npm run build` succeeds.
- End-to-end browser verification: copy link → open in a fresh context → confirm court/date/slot auto-selected + auto-scrolled to contact form + unavailable slot handling + full checkout to VietQR modal.
