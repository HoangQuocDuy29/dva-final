export type TournamentOpsEmailType =
  | 'APPROVED'
  | 'SCHEDULE_POOLS'
  | 'ELIMINATION'
  | 'PODIUM'
  | 'CAPTAIN_NOTICE';

const BTL_GATE_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1792751386/dcf3e900-0bc9-4d37-9bce-045b3f7df0f3.png';
const BTL_VENUE_IMAGE =
  'https://res.cloudinary.com/dsezvx7xf/image/upload/v1793177550/4855e108-747c-4517-8f29-eb130796805b.png';
const SITE_ORIGIN = 'https://dva-volleyball-hanoi.com';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapOpsShell(title: string, badge: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px 12px;background:#0b0f19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
  <div style="max-width:620px;margin:0 auto;background:#111827;border:1px solid #1e293b;border-radius:20px;overflow:hidden;">
    <div style="padding:24px 28px;background:linear-gradient(135deg,#8b0000 0%,#ea580c 100%);">
      <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#fde68a;">${esc(badge)}</div>
      <h1 style="margin:6px 0 0;font-size:21px;line-height:1.3;color:#ffffff;">${esc(title)}</h1>
    </div>
    <div style="padding:24px 28px;font-size:14px;line-height:1.65;color:#cbd5e1;">
      ${bodyHtml}
    </div>
    <div style="padding:16px 28px;border-top:1px solid #1e293b;background:#0b0f19;font-size:12px;color:#64748b;text-align:center;">
      DVA Volleyball Club · 155 Truong Chinh, Thanh Xuan, Hanoi (BTL Thong Tin)<br/>
      Operational Tournament Notice · Hotline / Zalo: <strong style="color:#cbd5e1;">0768 299 329</strong>
    </div>
  </div>
</body>
</html>`;
}

export function buildAthleteApprovedEmail(p: {
  tournamentName: string;
  tournamentSlug: string;
  athleteName: string;
  teamName: string;
  jerseyNumber: number;
  position: string;
  startDate: string;
  customNote?: string;
}): { subject: string; html: string } {
  const cleanNote = String(p.customNote || '').trim();
  const subject = `[DVA Tournament] Kết quả duyệt / Roster Approved — ${p.teamName} (#${p.jerseyNumber})`;
  const html = wrapOpsShell(
    `Kết quả duyệt · You're Officially Approved!`,
    p.tournamentName,
    `<p>Chào / Hi <strong style="color:#fff;">${esc(p.athleteName)}</strong>,</p>
     <p>Chúc mừng bạn! Hồ sơ đăng ký tham gia <strong style="color:#fb923c;">${esc(p.tournamentName)}</strong> của bạn đã được Ban Tổ Chức <strong>DUYỆT CHÍNH THỨC (APPROVED)</strong>.</p>
     <p style="font-size:13px;color:#94a3b8;margin-top:-6px;">Your registration for <strong style="color:#fdba74;">${esc(p.tournamentName)}</strong> has been officially <strong>APPROVED</strong> by the Organizing Committee.</p>
     <div style="margin:16px 0;padding:16px;border-radius:12px;background:#0b0f19;border:1px solid #1e293b;">
       <div><strong>Đội / Team:</strong> ${esc(p.teamName)}</div>
       <div><strong>Số áo / Jersey:</strong> #${esc(p.jerseyNumber)}</div>
       <div><strong>Vị trí / Position:</strong> ${esc(p.position)}</div>
       <div><strong>Ngày thi đấu / Date:</strong> ${esc(p.startDate)}</div>
     </div>
     ${cleanNote ? `<div style="margin:14px 0;padding:12px 14px;border-radius:12px;background:#172554;border:1px solid #1d4ed8;color:#dbeafe;white-space:pre-line;"><strong style="color:#93c5fd;">Ghi chú từ BTC / Note:</strong><br/>${esc(cleanNote)}</div>` : ''}
     <p style="color:#fde68a;"><strong>Lưu ý / Reminder:</strong> Vui lòng mang theo <strong>Thẻ Học Sinh / Sinh Viên (Student ID Card)</strong> để đối chiếu khi check-in ít nhất 30 phút trước giờ khai mạc.</p>
     <p><a href="${SITE_ORIGIN}/tournaments/${esc(p.tournamentSlug)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#ea580c;color:#fff;text-decoration:none;font-weight:700;">Xem trang giải đấu / View Tournament Hub</a></p>`
  );
  return { subject, html };
}

export function buildScheduleAndPoolsEmail(p: {
  tournamentName: string;
  tournamentSlug: string;
  recipientName: string;
  teamName?: string;
  pool?: string | null;
  startDate: string;
  startTime?: string;
  location: string;
  mapsUrl?: string;
}): { subject: string; html: string } {
  const bracketUrl = `${SITE_ORIGIN}/tournaments/${p.tournamentSlug}/bracket`;
  const scheduleUrl = `${SITE_ORIGIN}/tournaments/${p.tournamentSlug}/schedule`;
  const subject = `[DVA Tournament] Official Pools, Schedule & Venue Guide — ${p.tournamentName}`;
  const html = wrapOpsShell(
    `Official Pools & Match Schedule`,
    p.tournamentName,
    `<p>Hi <strong style="color:#fff;">${esc(p.recipientName)}</strong>,</p>
     <p>The official pools and 2-court match schedule (<strong>Court A &amp; Court B</strong>) for <strong>${esc(p.tournamentName)}</strong> are now live!</p>
     ${p.teamName ? `<div style="margin:14px 0;padding:14px;border-radius:12px;background:#0b0f19;border:1px solid #1e293b;"><strong>Team:</strong> ${esc(p.teamName)}${p.pool ? ` · <strong style="color:#38bdf8;">Pool ${esc(p.pool)}</strong>` : ''}</div>` : ''}
     <p style="color:#fde68a;"><strong>Check-In Notice:</strong> Please arrive <strong>30 minutes early</strong> (${esc(p.startTime || '07:30')} on ${esc(p.startDate)}) with your <strong>Student ID Card</strong>.</p>
     <p>
       <a href="${bracketUrl}" style="display:inline-block;margin-right:8px;padding:10px 16px;border-radius:10px;background:#ea580c;color:#fff;text-decoration:none;font-weight:700;">View Live Bracket</a>
       <a href="${scheduleUrl}" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#0284c7;color:#fff;text-decoration:none;font-weight:700;">View Court A/B Schedule</a>
     </p>
     <div style="margin-top:18px;padding:14px;border-radius:12px;background:#0b0f19;border:1px solid #1e293b;">
       <div style="font-weight:700;color:#fff;margin-bottom:8px;">Venue: ${esc(p.location)}</div>
       ${p.mapsUrl ? `<div style="margin-bottom:10px;"><a href="${esc(p.mapsUrl)}" style="color:#38bdf8;">Open Google Maps Directions</a></div>` : ''}
       <img src="${BTL_GATE_IMAGE}" alt="Main Gate - 155 Truong Chinh" style="max-width:100%;border-radius:8px;margin-bottom:10px;display:block;" />
       <img src="${BTL_VENUE_IMAGE}" alt="BTL Thong Tin Court Venue" style="max-width:100%;border-radius:8px;display:block;" />
     </div>`
  );
  return { subject, html };
}

export function buildEliminationThankYouEmail(p: {
  tournamentName: string;
  recipientName: string;
  teamName: string;
  albumUrl?: string;
}): { subject: string; html: string } {
  const subject = `[DVA Tournament] Thank You for Competing, ${p.teamName}!`;
  const html = wrapOpsShell(
    `Thank You for Playing Your Heart Out!`,
    p.tournamentName,
    `<p>Hi <strong style="color:#fff;">${esc(p.recipientName)}</strong>,</p>
     <p>Thank you and <strong style="color:#fb923c;">${esc(p.teamName)}</strong> for competing with incredible energy and sportsmanship at <strong>${esc(p.tournamentName)}</strong>.</p>
     <p>Although your tournament run has wrapped up, every rally and point made this competition unforgettable. We look forward to seeing you back on court at future DVA events!</p>
     ${p.albumUrl ? `<p><a href="${esc(p.albumUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#0284c7;color:#fff;text-decoration:none;font-weight:700;">View Tournament Photo Album</a></p>` : ''}`
  );
  return { subject, html };
}

export function buildPodiumCongratsEmail(p: {
  tournamentName: string;
  recipientName: string;
  teamName: string;
  rankLabel: string;
  albumUrl?: string;
}): { subject: string; html: string } {
  const subject = `🏆 Congratulations ${p.teamName} — ${p.rankLabel} at ${p.tournamentName}!`;
  const html = wrapOpsShell(
    `Congratulations · ${p.rankLabel}!`,
    p.tournamentName,
    `<p>Hi <strong style="color:#fff;">${esc(p.recipientName)}</strong>,</p>
     <p>Huge congratulations to <strong style="color:#facc15;">${esc(p.teamName)}</strong> on finishing <strong>${esc(p.rankLabel)}</strong> at <strong>${esc(p.tournamentName)}</strong>!</p>
     <p>As a podium finisher, we warmly invite you and your teammates to join an upcoming friendly scrimmage with <strong>DVA Volleyball Club</strong> at BTL Thong Tin.</p>
     ${p.albumUrl ? `<p><a href="${esc(p.albumUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#eab308;color:#0f172a;text-decoration:none;font-weight:800;">View Podium &amp; Tournament Photos</a></p>` : ''}`
  );
  return { subject, html };
}

export function buildCaptainNoticeEmail(p: {
  tournamentName: string;
  captainName: string;
  teamName: string;
  customSubject: string;
  customMessage: string;
  inviteLink?: string;
}): { subject: string; html: string } {
  const subject = `[Captain Notice · ${p.tournamentName}] ${p.customSubject}`;
  const html = wrapOpsShell(
    p.customSubject,
    `Captain Notice · ${p.tournamentName}`,
    `<p>Hi Captain <strong style="color:#fff;">${esc(p.captainName)}</strong> (<strong style="color:#fb923c;">${esc(p.teamName)}</strong>),</p>
     <div style="white-space:pre-line;padding:14px;border-radius:12px;background:#0b0f19;border:1px solid #1e293b;color:#e2e8f0;">${esc(p.customMessage)}</div>
     ${p.inviteLink ? `<p style="margin-top:14px;"><strong>Your Private Athlete Join Link:</strong><br/><a href="${esc(p.inviteLink)}" style="color:#38bdf8;">${esc(p.inviteLink)}</a></p>` : ''}`
  );
  return { subject, html };
}
