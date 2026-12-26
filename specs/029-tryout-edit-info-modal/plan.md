# Implementation Plan: Consolidate Tryout Edit Into Single SUPERADMIN Modal

## 1. Backend (`server/`)
- **`server/utils/schemas.ts`**: Extend `TRYOUT_PATCH_SCHEMA` with `phone: S(50)`, `zalo: S(50)`, `email: OPTIONAL_EMAIL`, `gmail: OPTIONAL_EMAIL`, `instagram: S(100)`.
- **`server/modules/tryouts/tryouts.routes.ts`**: Guard all identity/contact fields (`fullName`, `name`, `phone`, `zalo`, `email`, `gmail`, `instagram`) in `PATCH /api/admin/tryouts/:id` with `isSuperAdmin(req.user)` (`403` for `ADMIN`/`REF`) and reject explicit `null` `fullName`/`name` (`400`).
- **`server/modules/tryouts/tryouts.service.ts`**: Extend `updateTryoutApplication` to accept `phone`/`zalo`, `email`/`gmail`, `instagram`, re-assert `SUPERADMIN`, trim all fields, validate non-empty email format, persist to `memberApplication`, keep `APPROVED` player name sync intact, and return `toApplicationDto(updated, isSuperAdminUser)`.

## 2. Frontend (`src/`)
- **`src/services/api.ts`**: Extend `memberService.updateTryout` payload type with optional `zalo`, `phone`, `gmail`, `email`, `instagram`.
- **`src/pages/admin/hooks/useApplicationActions.ts`**: Replace `handleUpdateApplicationName` with `handleUpdateApplicationInfo` calling `memberService.updateTryout` with trimmed fields, updating `applications` state immediately, and refreshing `players` if `APPROVED` and `fullName` changed.
- **`src/pages/admin/components/applications/EditTryoutInfoModal.tsx`**: Build a compact single-layer Dark Glassmorphism (`rounded-2xl`) modal with 2-column inputs (`Họ và tên *`, `Số điện thoại / Zalo`, `Email`, `Instagram (tùy chọn)`), client-side validation (non-empty name, basic email format), loading spinner, error alert, and `Hủy` / `Lưu thay đổi` buttons.
- **`src/pages/admin/tabs/ApplicationsTab.tsx`**: Remove inline pencil button and inline name-editing state/handlers; add `Chỉnh sửa thông tin` (`Pencil`, `SUPERADMIN` only) to the `...` Actions menu; wire `EditTryoutInfoModal` with toast notifications.

## 3. Sync & Verification
- Sync `ARCHITECTURE.md` with the consolidated modal and `PATCH /api/admin/tryouts/:id` fields.
- Run `npx tsc --noEmit` and `npm run build`.
- Verify UI behavior, validation, persistence across reload, and `403` RBAC protection for `ADMIN` / `REF`.
