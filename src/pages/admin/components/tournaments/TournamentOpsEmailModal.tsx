import React, { useState } from 'react';
import { Loader2, Mail, Send, X } from 'lucide-react';
import { Tournament } from '../../../../types';
import { tournamentService } from '../../../../services/api';

type OpsEmailType = 'APPROVED' | 'SCHEDULE_POOLS' | 'ELIMINATION' | 'PODIUM' | 'CAPTAIN_NOTICE';

interface TournamentOpsEmailModalProps {
  isOpen: boolean;
  tournament: Tournament;
  onClose: () => void;
  notify: (msg: string, durationMs?: number) => void;
}

const TEMPLATES: Array<{ id: OpsEmailType; label: string; desc: string }> = [
  { id: 'APPROVED', label: '1. Athlete Approved', desc: 'Send personalized team, jersey & position confirmation to VERIFIED athletes.' },
  { id: 'SCHEDULE_POOLS', label: '2. Schedule, Pools & Venue', desc: 'Send Bracket/Schedule links, BTL Thong Tin gate/venue images & 30-min arrival reminder.' },
  { id: 'ELIMINATION', label: '3. Elimination Thank-You', desc: 'Thank eliminated teams (non-podium) with optional photo album link.' },
  { id: 'PODIUM', label: '4. Podium Top 1–2–3', desc: 'Congratulate 1st, 2nd & 3rd place teams + DVA scrimmage invite.' },
  { id: 'CAPTAIN_NOTICE', label: '5. Captain / Coach Notice', desc: 'Send custom operational notice (fees, draw, roster lock, emergency) to Captains only.' },
];

export const TournamentOpsEmailModal: React.FC<TournamentOpsEmailModalProps> = ({
  isOpen,
  tournament,
  onClose,
  notify,
}) => {
  const [type, setType] = useState<OpsEmailType>('SCHEDULE_POOLS');
  const [teamId, setTeamId] = useState('');
  const [albumUrl, setAlbumUrl] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [sending, setSending] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await tournamentService.sendOpsEmails(tournament.id, {
        type,
        teamId: teamId || undefined,
        albumUrl: albumUrl.trim() || undefined,
        customSubject: customSubject.trim() || undefined,
        customMessage: customMessage.trim() || undefined,
      });
      if (res.totalTargeted === 0) {
        notify('No matching recipients with email addresses found.');
      } else {
        notify(
          `Batch email dispatched: ${res.sentCount}/${res.totalTargeted} sent (${res.batchesCount} batch${res.batchesCount > 1 ? 'es' : ''})${res.failedCount > 0 ? ` · ${res.failedCount} failed` : ''}.`,
          6000
        );
        onClose();
      }
    } catch (err: any) {
      notify(err?.message || 'Unable to send operational batch emails.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07090E]/85 backdrop-blur-xl"
      onClick={() => !sending && onClose()}
    >
      <div
        className="w-full max-w-xl dva-glass-modal bg-[#0B0D12]/95 border border-white/15 rounded-3xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-black text-sm text-white">Operational Batch Emails (Resend)</h3>
              <p className="text-[11px] text-slate-400">{tournament.name} · Chunked 100/batch (Zero 429)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSend} className="p-5 space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-bold mb-1.5">Email Template</label>
            <div className="space-y-1.5">
              {TEMPLATES.map((tpl) => (
                <label
                  key={tpl.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    type === tpl.id
                      ? 'bg-orange-500/15 border-orange-500/50 text-white'
                      : 'bg-white/[0.02] border-white/10 text-slate-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <input
                    type="radio"
                    name="ops-email-type"
                    checked={type === tpl.id}
                    onChange={() => setType(tpl.id)}
                    className="accent-[#F97316] mt-0.5"
                  />
                  <div>
                    <div className="font-bold">{tpl.label}</div>
                    <div className="text-[11px] text-slate-400">{tpl.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-bold mb-1">Target Team (Optional)</label>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
            >
              <option value="">All Eligible Teams</option>
              {tournament.teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name} {tm.pool ? `(Pool ${tm.pool})` : ''}
                </option>
              ))}
            </select>
          </div>

          {(type === 'ELIMINATION' || type === 'PODIUM') && (
            <div>
              <label className="block text-slate-300 font-bold mb-1">Photo Album URL (Optional)</label>
              <input
                type="url"
                value={albumUrl}
                onChange={(e) => setAlbumUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
              />
            </div>
          )}

          {type === 'CAPTAIN_NOTICE' && (
            <>
              <div>
                <label className="block text-slate-300 font-bold mb-1">Notice Subject *</label>
                <input
                  type="text"
                  required
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="e.g. Pool Draw Results & Roster Lock Deadline"
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">Notice Message *</label>
                <textarea
                  required
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Enter instructions for Team Captains / Coaches..."
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/[0.06] text-slate-300 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#8B0000] to-[#F97316] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Send Batch Email</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
