import { getMailSender, getResendApiKey, getResendClient } from '../email.service';
export {
  type TournamentOpsEmailType,
  buildTeamApprovedCaptainEmail,
  buildAthleteApprovedEmail,
  buildScheduleAndPoolsEmail,
  buildEliminationThankYouEmail,
  buildPodiumCongratsEmail,
  buildCaptainNoticeEmail,
} from '../../../src/shared/tournamentOpsEmail';

export interface BatchEmailMessage {
  to: string;
  subject: string;
  html: string;
  headers?: Record<string, string>;
}

export interface BatchSendSummary {
  totalTargeted: number;
  sentCount: number;
  failedCount: number;
  batchesCount: number;
  errors: string[];
}

/**
 * Chunked Resend batch dispatch (up to 100 emails per API request) to avoid 429 rate limits.
 */
export async function sendResendBatch(messages: BatchEmailMessage[]): Promise<BatchSendSummary> {
  if (messages.length === 0) {
    return { totalTargeted: 0, sentCount: 0, failedCount: 0, batchesCount: 0, errors: [] };
  }
  const apiKey = getResendApiKey();
  if (!apiKey) {
    return {
      totalTargeted: messages.length,
      sentCount: 0,
      failedCount: messages.length,
      batchesCount: 0,
      errors: ['RESEND_API_KEY is not configured.'],
    };
  }

  const client = getResendClient();
  const sender = getMailSender().from;
  const CHUNK_SIZE = 100;
  let sentCount = 0;
  let failedCount = 0;
  let batchesCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
    const chunk = messages.slice(i, i + CHUNK_SIZE);
    batchesCount += 1;
    try {
      const payload = chunk.map((m) => ({
        from: sender,
        to: [m.to],
        subject: m.subject,
        html: m.html,
        ...(m.headers ? { headers: m.headers } : {}),
      }));
      const res = await client.batch.send(payload);
      if (res.error) {
        failedCount += chunk.length;
        errors.push(`Batch #${batchesCount}: ${res.error.message || 'Resend batch error'}`);
      } else {
        sentCount += chunk.length;
      }
    } catch (err: any) {
      failedCount += chunk.length;
      errors.push(`Batch #${batchesCount}: ${err?.message || 'Unexpected batch error'}`);
    }
  }

  return {
    totalTargeted: messages.length,
    sentCount,
    failedCount,
    batchesCount,
    errors,
  };
}
