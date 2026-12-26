# Spec 033 — Varsity Team Registration Polish (`schoolName` Optional, 24h Alert & Captain Approval Email)

## Goal
Improve the `REGISTER YOUR TEAM` flow on `/tournaments/:slug` (especially `DVA VARSITY 2027`) and Admin Dashboard (`?tab=tournaments`) with Zero Schema Change and Zero New Dependency:

1. **Optional `schoolName`:** Teams and athletes not affiliated with an international school can leave `Trường học / Club (Không bắt buộc)` empty (`""` or `null`) without frontend or backend `400` validation errors.
2. **Captain 24h Confirmation Card:** Immediately after a Captain finishes submitting a team (free/waitlist) or clicks `"I Have Completed Payment Transfer"` (VietQR), display a clean Dark Mode single-layer confirmation card displaying safe details (Team Name, Tournament Name, Status `Chờ xác nhận (Pending verification)`) and the bilingual VI/EN message confirming **Nathan** will respond within **24 hours**.
3. **Captain `Team Approved` Email with Preview (`SUPERADMIN` only):** Add a `Gửi mail duyệt đội` button on each team row in Admin Dashboard → Tournaments that opens the existing `Xem trước Email (Preview)` modal (`TournamentOpsEmailModal`) with a bilingual VI/EN `TEAM_APPROVED` template containing tournament schedule/venue (`24/01/2027 • 09:00–20:30`, `155 Trường Chinh, Thanh Xuân, Hà Nội`), private athlete invite link (`inviteCode`, if present), and organizer contact (**Hoàng Quốc Duy / Nathan — Zalo `0768 299 329`**), sending via Resend only upon explicit `SUPERADMIN` confirmation.

## Non-Goals & Guardrails
- Zero changes to `prisma/schema.prisma`.
- Zero new npm dependencies.
- Do not bloat `server/utils/email.service.ts`; place template builder in `src/shared/tournamentOpsEmail.ts` so Preview and Resend share identical HTML.
- Enforce `SUPERADMIN`-only visibility and API access for `Gửi mail duyệt đội`.
