import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { marketingService } from '../services/api';

export const UnsubscribePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();
  const [status, setStatus] = useState<'loading' | 'done' | 'error'>(token ? 'loading' : 'error');
  const [message, setMessage] = useState(
    token ? 'Processing your unsubscribe request...' : 'Invalid or missing unsubscribe token.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await marketingService.unsubscribe(token);
        if (!active) return;
        setStatus('done');
        setMessage(
          res.alreadyUnsubscribed
            ? 'This email address is already unsubscribed from DVA promotional newsletters.'
            : 'You have been successfully unsubscribed from DVA Volleyball Club promotional emails.'
        );
      } catch (err: any) {
        if (!active) return;
        setStatus('error');
        setMessage(err?.message || 'Unable to process unsubscribe link.');
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-3xl dva-glass-panel p-8 text-center space-y-4">
        {status === 'loading' ? (
          <Loader2 className="w-10 h-10 text-orange-400 animate-spin mx-auto" />
        ) : status === 'done' ? (
          <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center mx-auto text-emerald-300">
            <CheckCircle2 className="w-8 h-8" />
          </div>
        ) : (
          <div className="w-14 h-14 rounded-full bg-red-500/20 border border-red-400/50 flex items-center justify-center mx-auto text-red-300">
            <AlertCircle className="w-8 h-8" />
          </div>
        )}

        <h1 className="font-heading font-black text-xl text-white flex items-center justify-center gap-2">
          <MailCheck className="w-5 h-5 text-orange-400" />
          <span>Newsletter Preferences</span>
        </h1>
        <p className="text-xs text-slate-300 leading-relaxed">{message}</p>
        <p className="text-[11px] text-slate-500">
          Note: Essential tournament operational notices (match schedules, roster approvals) are sent separately only when you register for a tournament.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-white text-slate-950 font-bold text-xs hover:brightness-95"
          >
            Back to DVA Home
          </Link>
        </div>
      </div>
    </div>
  );
};
