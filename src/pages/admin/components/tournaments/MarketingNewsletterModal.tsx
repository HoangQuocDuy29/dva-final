import React, { useEffect, useState } from 'react';
import { Loader2, Megaphone, Send, X } from 'lucide-react';
import { marketingService } from '../../../../services/api';

interface MarketingNewsletterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notify: (msg: string, durationMs?: number) => void;
}

export const MarketingNewsletterModal: React.FC<MarketingNewsletterModalProps> = ({
  isOpen,
  onClose,
  notify,
}) => {
  const [activeCount, setActiveCount] = useState<number | null>(null);
  const [unsubCount, setUnsubCount] = useState<number>(0);
  const [subject, setSubject] = useState('');
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [ctaLabel, setCtaLabel] = useState('View on DVA Store');
  const [ctaUrl, setCtaUrl] = useState('https://dva-volleyball-hanoi.com/shop');
  const [bannerUrl, setBannerUrl] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    marketingService
      .getSubscribers()
      .then((res) => {
        setActiveCount(res.activeCount);
        setUnsubCount(res.unsubscribedCount);
      })
      .catch(() => setActiveCount(null));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await marketingService.sendCampaign({
        subject: subject.trim(),
        headline: headline.trim(),
        body: body.trim(),
        ctaLabel: ctaLabel.trim() || undefined,
        ctaUrl: ctaUrl.trim() || undefined,
        bannerUrl: bannerUrl.trim() || undefined,
      });
      notify(
        `Newsletter sent: ${res.sentCount}/${res.totalTargeted} opt-in subscribers (${res.batchesCount} batch).`,
        6000
      );
      onClose();
    } catch (err: any) {
      notify(err?.message || 'Unable to send newsletter campaign.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#07090E]/85 backdrop-blur-xl"
      onClick={() => !sending && onClose()}
    >
      <div
        className="w-full max-w-xl dva-glass-modal bg-[#0B0D12]/95 border border-white/15 rounded-3xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-500/15 border border-purple-400/35 flex items-center justify-center text-purple-300">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-heading font-black text-sm text-white">DVA Marketing Newsletter</h3>
              <p className="text-[11px] text-slate-400">
                Opt-in subscribers only ({activeCount ?? '...'} active · {unsubCount} unsubscribed) · Auto Unsubscribe footer
              </p>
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

        <form onSubmit={handleSend} className="p-5 space-y-3.5 text-xs">
          <div>
            <label className="block text-slate-300 font-bold mb-1">Email Subject *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. New DVA 2027 Pro Jersey Drop + Open Training Invitation!"
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-bold mb-1">Newsletter Headline *</label>
            <input
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. Limited-Edition 2027 Jersey Now Available"
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-300 font-bold mb-1">Message Body *</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Introduce new jerseys, gear, or invite subscribers to DVA open training sessions..."
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-bold mb-1">CTA Button Label</label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-bold mb-1">CTA Link URL</label>
              <input
                type="url"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-300 font-bold mb-1">Banner Image URL (Optional)</label>
            <input
              type="url"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/..."
              className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/15 text-white"
            />
          </div>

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
              disabled={sending || activeCount === 0}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-orange-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Send Newsletter ({activeCount ?? 0})</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
