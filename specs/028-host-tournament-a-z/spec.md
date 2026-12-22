# Spec 028 — Host Tournament A–Z (DVA Hosted Jan 2027)

**Status:** APPROVED — Đang triển khai từ `P0` · **Ngày:** 2026-12-22
**Phạm vi:** Hệ thống giải DVA tự host (tháng 1/2027). Giữ nguyên ổn định 100% luồng hiện tại của giải Black Cat (27/12/2026).
**Ràng buộc:** Zero New Dependency · GPU Single-Layer Glassmorphism · Additive-only schema (Constitution II) · Public UI 100% English (Constitution I)

Chú thích: ✅ Đã có & dùng ngay · ⚠️ Có một phần · ❌ Chưa có

---

## Quyết định đã chốt (22/12/2026)

1. **Năm sinh trên trang Public (F4):** **ẨN hoàn toàn** `birthYear` trên mọi Web/API Public để bảo vệ học sinh dưới 18 tuổi. Public chỉ hiển thị **tên trường** (`schoolName`, nếu có). Chỉ **`SUPERADMIN`** xem được năm sinh trong Dashboard.
2. **Thứ tự xếp hạng (`Tie-breaker`, F5):** Chuyển sang **`Số trận thắng → Hiệu số set (setsWon - setsLost) → Hiệu số điểm (pointsFor - pointsAgainst) → Đối đầu trực tiếp (H2H)`** (bỏ bước Điểm FIVB).
3. **Quyền xem thông tin liên hệ VĐV:** **`ADMIN` và `REF` KHÔNG được xem** SĐT, Email, SĐT phụ huynh, hay năm sinh VĐV. **Chỉ duy nhất `SUPERADMIN`** được phép xem và xuất các trường nhạy cảm này (strip ở API cho mọi role khác).
4. **Thứ tự triển khai:** Thực hiện tuần tự **`P0 → P1 → P2 → P3 → P4 → P5 → P6`**, chạy `npx tsc --noEmit` và `npm run build` sau mỗi phase.

---

## 0. Phát hiện quan trọng (đọc trước)

| # | Vấn đề | Bằng chứng | Mức độ |
|---|---|---|---|
| F1 | **ADMIN thấy tab Tournaments nhưng mọi API giải đấu đều `requireSuperAdmin` → ADMIN bấm gì cũng 403.** | `src/pages/admin/constants.ts` (`ADMIN_ALLOWED_TABS` có `TOURNAMENTS`) vs `server/modules/tournaments/tournaments.routes.ts` (tất cả route dùng `requireSuperAdmin`) | 🔴 Bug hiện hữu |
| F2 | Chưa có role `REF`. | `enum UserRole` trong `prisma/schema.prisma` + `src/types/index.ts` | 🔴 Chặn mục 4 |
| F3 | Giới hạn 8 đội chỉ đếm đội **đã PAID** → đội chưa đóng tiền đăng ký vô hạn, không có Waitlist. | `registerTeamPublic()` `tournaments.service.ts` (~L216: `paidCount >= maxTeams`) | 🟠 |
| F4 | **Mâu thuẫn yêu cầu:** spec muốn hiển thị năm sinh public, nhưng hiện `birthYear` được coi là PII và strip khỏi Public API (comment ở `TournamentPlayer.birthYear`). | `schema.prisma` L767 | ❓ Cần quyết định |
| F5 | **Mâu thuẫn tie-breaker:** engine hiện xét *Thắng → FIVB points → Tỉ lệ set → Tỉ lệ điểm → Đối đầu*; spec muốn *Thắng → **Hiệu số** set → **Hiệu số** điểm → Đối đầu*. | `computePoolStandings()` `src/shared/tournaments.ts` ~L575 | ❓ Cần quyết định |
| F6 | Hai hệ đăng ký song song: `TournamentTeam/TournamentPlayer` (giải HOSTED, đội khách) và `TournamentCheckIn` (tuyển chọn squad DVA cho giải mời). Luồng mới **phải mở rộng TournamentPlayer**, không dùng CheckIn. | `schema.prisma` L715–879 | ℹ️ Định hướng |
| F7 | `email.service.ts` đã **3.716 dòng**; batch hiện gửi tuần tự `sleep(550)` từng mail, không dùng `resend.batch.send`. | `notifyBatchTournamentCheckIns()` `tournaments.checkin.service.ts` L930–965 | 🟠 |
| F8 | Email marketing tới học sinh/phụ huynh cần **opt-in riêng** (không thể tái dùng email đăng ký giải để gửi quảng cáo — NĐ 91/2020 về chống tin rác). | — | ⚠️ Pháp lý |

---

## 1. Luồng đăng ký (8 đội, học sinh trường quốc tế)

| Hạng mục | TT | Hiện trạng / File liên quan | Cần làm |
|---|---|---|---|
| Form đội trưởng: tên đội, viết tắt, tên/SĐT/email ĐT | ⚠️ | `CaptainRegisterModal.tsx`, `POST /tournaments/:slug/register`, `TournamentTeam.captainName/Phone/Email/shortName` | Thêm `schoolName`; `shortName` hiện cắt 6 ký tự → ép 3–4; tách bước: **ĐT chỉ tạo đội, không bắt buộc nhập roster** (hiện `players` là required). |
| Team Code / link mời `/join?team=BIS1` | ❌ | — | `TournamentTeam.inviteCode String? @unique` sinh khi duyệt/khóa đội. |
| Đủ 8 đội tự khóa + Waitlist | ⚠️ | `maxTeams=8` có; chỉ đếm PAID (F3); không waitlist | `teamStatus String @default("PENDING")` (PENDING/APPROVED/WAITLIST/REJECTED); đếm đội non-cancelled; vượt cap → WAITLIST. |
| VĐV tự đăng ký qua link (đội chọn sẵn) | ❌ | Chỉ có ĐT nhập hộ roster | Endpoint public mới `GET/POST /tournaments/:slug/join?team=CODE` + component form mới. |
| Trường VĐV: họ tên, năm sinh, vị trí, số áo | ✅ | `TournamentPlayer.fullName/birthYear/position/jerseyNumber`, enum `VolleyballPosition` đủ OH/MB/OP/S/L | — |
| Trường VĐV: trường, SĐT/Zalo, email, SĐT phụ huynh, waiver | ❌ | `TournamentPlayer` không có các cột này | Thêm `schoolName, phone, email, guardianName, guardianPhone, waiverAcceptedAt`. |
| Không bắt buộc ảnh | ✅ | `avatarUrl` nullable; CheckIn đã theo triết lý "no image upload" | — |

## 2. Duyệt danh sách & hiển thị public

| Hạng mục | TT | Hiện trạng / File | Cần làm |
|---|---|---|---|
| Duyệt từng VĐV Approved/Reserve/Rejected | ⚠️ | `TournamentPlayer.eligibilityStatus` (PENDING_CHECK/VERIFIED/FLAGGED/REJECTED) — String, thêm `RESERVE` không cần migration; UI ở `TeamsFeesPanel.tsx` | Map nhãn Approved=VERIFIED, thêm RESERVE, nút 3 trạng thái. |
| Nút **Duyệt cả đội** | ⚠️ | `POST /tournaments/:id/teams/:teamId/verify-roster` → `verifyTeamRoster()` đã có | Thêm điều kiện "PAID + đủ nhân sự tối thiểu", set `teamStatus=APPROVED` + sinh `inviteCode`. |
| `Participating Teams (8)` + `Team Drawer` | ✅ | `TournamentOverviewView.tsx`, `TeamRosterDrawer.tsx` (số áo, vị trí, cờ + mã QG) | Thêm hiển thị trường (và năm sinh nếu chốt F4). |
| Cờ + mã QG cho VĐV đội khách | ⚠️ | Cờ lấy từ `linkedPlayer.countryCode` (chỉ VĐV DVA) | Thêm `TournamentPlayer.countryCode String?` (form VĐV chọn qua `CountrySelect.tsx` có sẵn). |
| Ẩn SĐT/Email khỏi Public | ✅ | `stripSensitiveDataForRole()` `rbac.middleware.ts`; `includeContacts = isSuperAdmin` ở routes | Bổ sung key `guardianPhone`, `guardianName` vào `SENSITIVE_FIELD_KEYS`; cờ cho phép ADMIN xem (nếu cấp). |

## 3. Hệ thống email

| Hạng mục | TT | Hiện trạng / File | Cần làm |
|---|---|---|---|
| Mail ĐT: xác nhận đăng ký + VietQR lệ phí | ✅ | `sendTournamentRegistrationEmail()` | — |
| Mail ĐT: bốc thăm, nhắc chốt roster, biên bản, khẩn cấp | ⚠️ | Có khung template `PRACTICE / MATCH_DAY / RESULT` trong `sendTournamentSelectionResultEmail()` nhưng gắn với CheckIn | Template "Captain Notice" chung (subject + body + CTA). |
| Gửi lô `resend.batch.send` | ❌ | Tuần tự + `sleep(550)` (F7); `resend@^6.35` **đã hỗ trợ** `batch.send` (≤100 mail/request) → không cần dependency mới | Helper `sendBatch(messages)` chunk 100. |
| 4 mail vận hành: Approved / Lịch & bảng / Bị loại / Top 3 | ⚠️ | Chỉ có "Selection Result" (DVA squad) | 4 template mới trong **file riêng** `server/utils/email/tournamentOps.templates.ts` (không phình `email.service.ts`). |
| Marketing / Newsletter + Unsubscribe | ❌ | Không có model, không có header `List-Unsubscribe` | Model `MarketingSubscriber` + token unsubscribe + route public + composer SUPERADMIN. |

## 4. Phân quyền ngày thi đấu (Court A / Court B)

| Hạng mục | TT | Hiện trạng / File | Cần làm |
|---|---|---|---|
| SUPERADMIN toàn quyền | ✅ | `requireSuperAdmin` khắp nơi | — |
| ADMIN vận hành giải (không xóa giải/tài chính/phân quyền) | ❌ (F1) | UI cho vào, API chặn | Middleware `requireTournamentOps` (SA+ADMIN) cho: matches/score, officials, players, teams update, check-in, seed; giữ SA cho delete tournament, finance-summary, fee/payment fields. |
| Role `REF` chỉ thấy 1 màn `Live Scoring` | ❌ (F2) | — | `UserRole.REF` (additive enum) + `REF_NAV_GROUP` 1 tab trong `constants.ts` + `requireScorer` (SA+ADMIN+REF) chỉ cho `PATCH .../matches/:id/score`. |
| Lọc sân Court A / Court B | ✅ | `CourtsideMatchesPanel.tsx` `courtFilter` ALL/A/B, `normalizeTournamentCourtName` | REF view mặc định chọn sân, lưu localStorage. |
| +1/−1 từng set, Start / End Set / Complete & Advance | ✅ | `stepPoint()`, `saveScore('LIVE')`, auto seed QF/SF/Final | Tách chế độ "compact" cho REF (ẩn sửa giờ/đội/xóa). |
| MVP trận (dropdown VĐV 2 đội) | ❌ | Chỉ có Dream Team toàn giải (`DreamTeamAwardsPanel.tsx`) | `TournamentMatch.mvpPlayerId String?`. |
| Trọng tài chính/biên dạng combobox `datalist` | ⚠️ | `officialId` + `assistantOfficialIds` chọn từ `TournamentOfficial` (select cứng) | Thêm `mainRefereeName String?`, `lineJudgeNames String[]` + `<datalist>` từ kho officials. |
| Lưu vết `updatedBy` | ❌ | — | `TournamentMatch.updatedById String?`, `updatedByName String?` ghi từ `req.user`. |

## 5. Năm tiêu chuẩn thực tế

| Tiêu chuẩn | TT | Hiện trạng / File | Cần làm |
|---|---|---|---|
| Eligibility tuổi (U18) + nhắc Student ID | ⚠️ | `requireBirthYear`, `genderRestriction`, `eligibilityStatus` | `Tournament.minBirthYear Int?` validate server; dòng nhắc Student ID trong mail lịch đấu + Rules. |
| Waiver + liên hệ khẩn cấp | ⚠️ | ĐT có `regulationsAccepted` (không lưu DB); `emergencyContact` chỉ có trong danh sách strip | Cột `guardianPhone`, `waiverAcceptedAt` per VĐV (mục 1). |
| Tie-breaker công khai | ⚠️ (F5) | Engine có H2H, ratio; `TournamentRulesAndOfficialsView.tsx` hiển thị rules | Chốt thứ tự, căn engine + text Rules. |
| Late substitution | ⚠️ | `isRosterLocked`, `registrationDeadline(+Time)` | `rosterLockAt` (deadline) + `TournamentPlayer.isLateSub` / `replacedPlayerId` cho thay chấn thương (SA/ADMIN duyệt). |
| Delay buffer + `Current / Up Next` + bản in | ⚠️ | Slot cứng 50′ (08:00 → 08:50 → 09:40) trong `buildGroupStage12MatchPlan()` | `Tournament.matchSlotMinutes`, `bufferMinutes`; strip "Now Playing / Up Next" mỗi sân trên `TournamentScheduleView.tsx`; CSS `@media print` cho lịch. |

---

## 6. Thay đổi schema tối thiểu (100% additive, `prisma db push` an toàn)

```prisma
enum UserRole { ... REF }                         // +1 giá trị

model Tournament {                                // +4
  minBirthYear     Int?
  matchSlotMinutes Int  @default(50)
  bufferMinutes    Int  @default(10)
  rosterLockAt     DateTime?
}
model TournamentTeam {                            // +3
  schoolName String?
  inviteCode String?  @unique
  teamStatus String   @default("PENDING")        // PENDING|APPROVED|WAITLIST|REJECTED
}
model TournamentPlayer {                          // +8
  schoolName String?  phone String?  email String?  countryCode String?
  guardianName String?  guardianPhone String?  waiverAcceptedAt DateTime?
  replacedPlayerId String?
}
model TournamentMatch {                           // +5
  mvpPlayerId String?  mainRefereeName String?  lineJudgeNames String[] @default([])
  updatedById String?  updatedByName String?
}
model MarketingSubscriber {                       // model mới (Phase 5)
  id String @id @default(uuid())  email String @unique  fullName String?
  source String  isSubscribed Boolean @default(true)
  unsubscribeToken String @unique  unsubscribedAt DateTime?  createdAt DateTime @default(now())
}
```

---

## 7. Lộ trình đề xuất (phase nhỏ, mỗi phase deploy độc lập)

| Phase | Nội dung | Schema | Ước lượng LOC |
|---|---|---|---|
| **P0 — RBAC fix + REF** | F1 + F2: `requireTournamentOps`, `requireScorer`, `REF_NAV_GROUP`, REF compact scoring view | `REF` | ~120–160 |
| **P1 — Đội trưởng & 8 slot** | Form ĐT tách roster, `schoolName`, cap non-cancelled + WAITLIST, `inviteCode` khi duyệt, nút Duyệt cả đội | Team +3 | ~200–250 |
| **P2 — VĐV tự đăng ký** | Trang `/tournaments/:slug/join?team=CODE`, waiver, guardian, eligibility U18, 3 trạng thái duyệt, strip PII mới | Player +8, Tournament +1 | ~300–350 |
| **P3 — Live Scoring nâng cao** | MVP trận, combobox trọng tài `datalist`, `updatedBy`, Now/Up Next public | Match +5 | ~200–250 |
| **P4 — Email vận hành theo lô** | `sendBatch` (resend.batch), 4 template + Captain Notice, file template riêng | — | ~350–450 |
| **P5 — Marketing newsletter** | Opt-in checkbox, `MarketingSubscriber`, unsubscribe route + `List-Unsubscribe` header, composer SA | Model mới | ~300 |
| **P6 — Tiêu chuẩn vận hành** | Tie-breaker chốt, slot/buffer cấu hình, late-sub, print CSS, Rules text | Tournament +3 | ~150–200 |

**Tổng:** ~1.600–1.950 LOC, 0 dependency mới, ~24 cột additive + 1 model. UI mới tái dùng glass tokens/`GlassSelect`/`CountrySelect` hiện có (1 lớp `backdrop-blur` duy nhất mỗi surface).

Ưu tiên khuyến nghị: **P0 → P3 → P1 → P2 → P4 → P6 → P5** nếu ngày thi đấu gần (P0+P3 phục vụ ngày thi đấu trực tiếp); ngược lại theo thứ tự số.

---

## 8. Trạng thái chốt quyết định

- [x] **F4:** Ẩn `birthYear` khỏi Public, chỉ hiện `schoolName`; chỉ `SUPERADMIN` xem `birthYear`.
- [x] **F5:** Thứ tự tie-breaker: *Wins → Set Diff → Point Diff → Head-to-Head* (bỏ FIVB points).
- [x] **PII:** Chỉ `SUPERADMIN` xem/xuất SĐT, Email, Guardian, BirthYear; strip với `ADMIN` và `REF`.
- [x] **Thứ tự:** Tuần tự `P0 → P1 → P2 → P3 → P4 → P5 → P6` cho giải DVA host tháng 1/2027.
