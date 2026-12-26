import { prisma } from '../../config/prisma';
import { HttpError } from '../../utils/validation';
import {
  BatchEmailMessage,
  BatchSendSummary,
  TournamentOpsEmailType,
  buildTeamApprovedCaptainEmail,
  buildAthleteApprovedEmail,
  buildCaptainNoticeEmail,
  buildEliminationThankYouEmail,
  buildPodiumCongratsEmail,
  buildScheduleAndPoolsEmail,
  sendResendBatch,
} from '../../utils/email/tournamentOps.templates';

export interface SendTournamentOpsPayload {
  type: TournamentOpsEmailType;
  teamId?: string;
  playerId?: string;
  albumUrl?: string;
  customSubject?: string;
  customMessage?: string;
}

export async function sendTournamentOpsEmails(
  tournamentId: string,
  payload: SendTournamentOpsPayload
): Promise<BatchSendSummary> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      teams: {
        where: payload.teamId ? { id: payload.teamId } : { teamStatus: { not: 'REJECTED' } },
        include: {
          players: {
            where: { eligibilityStatus: { in: ['VERIFIED', 'RESERVE'] } },
          },
        },
      },
    },
  });
  if (!tournament) throw new HttpError(404, 'Tournament not found.');

  const messages: BatchEmailMessage[] = [];
  const seenEmails = new Set<string>();
  const pushUnique = (to: string | null | undefined, built: { subject: string; html: string }) => {
    const clean = String(to || '').trim().toLowerCase();
    if (!clean || !clean.includes('@') || seenEmails.has(clean)) return;
    seenEmails.add(clean);
    messages.push({ to: clean, subject: built.subject, html: built.html });
  };

  if (payload.type === 'TEAM_APPROVED') {
    for (const tm of tournament.teams) {
      if (!tm.captainEmail) continue;
      pushUnique(
        tm.captainEmail,
        buildTeamApprovedCaptainEmail({
          tournamentName: tournament.name,
          tournamentSlug: tournament.slug,
          teamName: tm.name,
          captainName: tm.captainName || 'Captain',
          startDate: tournament.startDate,
          startTime: tournament.startTime ?? undefined,
          endTime: tournament.endTime ?? undefined,
          location: tournament.location,
          inviteCode: tm.inviteCode,
          customNote: payload.customMessage?.trim() || undefined,
        })
      );
    }
  } else if (payload.type === 'CAPTAIN_NOTICE') {
    if (!payload.customSubject?.trim() || !payload.customMessage?.trim()) {
      throw new HttpError(400, 'Captain Notice requires both a subject and message.');
    }
    for (const tm of tournament.teams) {
      if (!tm.captainEmail) continue;
      const inviteLink = tm.inviteCode
        ? `https://dva-volleyball-hanoi.com/tournaments/${tournament.slug}/join?team=${tm.inviteCode}`
        : undefined;
      pushUnique(
        tm.captainEmail,
        buildCaptainNoticeEmail({
          tournamentName: tournament.name,
          captainName: tm.captainName || 'Captain',
          teamName: tm.name,
          customSubject: payload.customSubject.trim(),
          customMessage: payload.customMessage.trim(),
          inviteLink,
        })
      );
    }
  } else if (payload.type === 'APPROVED') {
    for (const tm of tournament.teams) {
      for (const pl of tm.players) {
        if (pl.eligibilityStatus !== 'VERIFIED' || !pl.email) continue;
        if (payload.playerId && pl.id !== payload.playerId) continue;
        pushUnique(
          pl.email,
          buildAthleteApprovedEmail({
            tournamentName: tournament.name,
            tournamentSlug: tournament.slug,
            athleteName: pl.fullName,
            teamName: tm.name,
            jerseyNumber: pl.jerseyNumber,
            position: pl.position,
            startDate: tournament.startDate,
            customNote: payload.customMessage?.trim() || undefined,
          })
        );
      }
    }
  } else if (payload.type === 'SCHEDULE_POOLS') {
    for (const tm of tournament.teams) {
      if (tm.captainEmail) {
        pushUnique(
          tm.captainEmail,
          buildScheduleAndPoolsEmail({
            tournamentName: tournament.name,
            tournamentSlug: tournament.slug,
            recipientName: tm.captainName || tm.name,
            teamName: tm.name,
            pool: tm.pool,
            startDate: tournament.startDate,
            startTime: tournament.startTime ?? undefined,
            location: tournament.location,
            mapsUrl: tournament.mapsUrl ?? undefined,
          })
        );
      }
      for (const pl of tm.players) {
        if (!pl.email) continue;
        pushUnique(
          pl.email,
          buildScheduleAndPoolsEmail({
            tournamentName: tournament.name,
            tournamentSlug: tournament.slug,
            recipientName: pl.fullName,
            teamName: tm.name,
            pool: tm.pool,
            startDate: tournament.startDate,
            startTime: tournament.startTime ?? undefined,
            location: tournament.location,
            mapsUrl: tournament.mapsUrl ?? undefined,
          })
        );
      }
    }
  } else if (payload.type === 'ELIMINATION') {
    for (const tm of tournament.teams) {
      if (tm.finalRank && tm.finalRank <= 3) continue;
      if (tm.captainEmail) {
        pushUnique(
          tm.captainEmail,
          buildEliminationThankYouEmail({
            tournamentName: tournament.name,
            recipientName: tm.captainName || tm.name,
            teamName: tm.name,
            albumUrl: payload.albumUrl?.trim() || undefined,
          })
        );
      }
      for (const pl of tm.players) {
        if (!pl.email) continue;
        pushUnique(
          pl.email,
          buildEliminationThankYouEmail({
            tournamentName: tournament.name,
            recipientName: pl.fullName,
            teamName: tm.name,
            albumUrl: payload.albumUrl?.trim() || undefined,
          })
        );
      }
    }
  } else if (payload.type === 'PODIUM') {
    const rankLabels: Record<number, string> = {
      1: '1st Place — Champion 🥇',
      2: '2nd Place — Runner-Up 🥈',
      3: '3rd Place — Bronze 🥉',
    };
    const podiumTeams = tournament.teams.filter((tm) => tm.finalRank && tm.finalRank >= 1 && tm.finalRank <= 3);
    for (const tm of podiumTeams) {
      const rankLabel = rankLabels[tm.finalRank!] || `Rank #${tm.finalRank}`;
      if (tm.captainEmail) {
        pushUnique(
          tm.captainEmail,
          buildPodiumCongratsEmail({
            tournamentName: tournament.name,
            recipientName: tm.captainName || tm.name,
            teamName: tm.name,
            rankLabel,
            albumUrl: payload.albumUrl?.trim() || undefined,
          })
        );
      }
      for (const pl of tm.players) {
        if (!pl.email) continue;
        pushUnique(
          pl.email,
          buildPodiumCongratsEmail({
            tournamentName: tournament.name,
            recipientName: pl.fullName,
            teamName: tm.name,
            rankLabel,
            albumUrl: payload.albumUrl?.trim() || undefined,
          })
        );
      }
    }
  }

  return sendResendBatch(messages);
}
