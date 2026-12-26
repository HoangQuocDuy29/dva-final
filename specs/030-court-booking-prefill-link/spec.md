# Feature Specification: Pre-Filled Court Booking Share Link

**Feature Branch**: `030-court-booking-prefill-link`
**Created**: 2026-12-26
**Status**: In Progress

## 1. Purpose & Goals
Allow admins, coordinators, or group organizers to select a **Court (+ Sub-court), Date, and Time Slot** on `CourtBookingPage` (`/services/court-booking`) and click **`Copy Link gửi khách`** to generate a shareable pre-filled URL. When a customer opens that link, the page automatically selects the matching court, date, and slot (only after verifying live API availability), scrolls directly to the contact form (`autoScroll=1`), and guides them to fill contact info, check `TermsConsentCheckbox`, and generate the live VietQR payment code.

## 2. Functional & Safety Requirements
1. **URL Query Hydration (`src/pages/CourtBookingPage.tsx`)**:
   - Read `court` / `courtId` (matching `id` or `code`), `subCourt` / `sub`, `date` (`YYYY-MM-DD >= today`), `slots` / `time` (e.g. `19:00-21:00` or comma-separated list), and `autoScroll=1`.
   - Wait for real-time `bookings` & `closedSlots` API verification before auto-selecting a slot (never generate or show a static QR for an unverified slot).
   - If the requested slot is available: select it, display a compact notice banner above the contact form (*"Đã chọn sẵn lịch sân cho bạn — vui lòng kiểm tra lại và điền thông tin để nhận mã VietQR"*), and smoothly scroll to the contact form when `autoScroll=1`.
   - If the requested slot is booked, holding, closed, or unavailable: do NOT force-select it; show a clear warning banner so the customer picks another available slot.
   - Preserve the single-fetch `courts` SWR optimization (no double-fetch).
2. **Copy Share Link Control**:
   - Render a **`Copy Link gửi khách`** button in the `Order Summary & Checkout` header whenever a time slot is selected.
   - Copy `${window.location.origin}/services/court-booking?...` to the clipboard and show **`Đã copy link!`** feedback.

## 3. Constraints
- **Zero Schema Change & Zero New Dependencies**: `prisma/schema.prisma` and `package.json` untouched; net code diff `≤ +70` lines.
- **Quality Gate**: `npx tsc --noEmit` (0 errors) and `npm run build` succeed.
