import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ShieldCheck,
  ExternalLink,
  QrCode,
  ChevronRight,
  Building2,
  Hash,
  FileText,
} from 'lucide-react';

const FOOTER_POLICY_LINKS = [
  { label: 'Bảng giá dịch vụ', path: '/pricing' },
  { label: 'Chính sách thanh toán', path: '/policies/payment' },
  { label: 'Giao nhận & cung ứng dịch vụ', path: '/policies/delivery' },
  { label: 'Chính sách bảo hành', path: '/policies/warranty' },
  { label: 'Đổi trả & hoàn tiền', path: '/policies/refund' },
  { label: 'Bảo mật thông tin cá nhân', path: '/policies/privacy' },
  { label: 'Điều kiện giao dịch chung', path: '/policies/terms' },
] as const;

export const Footer: React.FC = () => {
  const { t } = useTranslation('common');

  return (
    <footer className="relative z-0 bg-transparent text-slate-400 text-sm">
      <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          
          {/* Col 1: Club Info */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-white">
              <div className="w-10 h-10 rounded-2xl overflow-hidden bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center font-black text-white text-base shadow-lg shadow-red-950 shrink-0">
                <img
                  src="/logo.webp"
                  alt="DVA Logo"
                  width={40}
                  height={40}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                    const fallback = (e.target as HTMLElement).nextElementSibling;
                    if (fallback) (fallback as HTMLElement).style.display = 'flex';
                  }}
                />
                <span className="font-black text-white text-sm hidden items-center justify-center w-full h-full">
                  DVA
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-heading font-black text-base text-white tracking-wide">
                  DVA VOLLEYBALL CLUB
                </span>
                <span className="text-[10px] tracking-widest text-slate-500 uppercase font-bold">
                  {t('footer.subtitle')}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {t('footer.description')}
            </p>

            <div className="space-y-2 text-xs text-slate-400 pt-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-500 shrink-0" />
                <span>{t('footer.ballStandard')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-orange-500 shrink-0" />
                <span>{t('footer.operatingHours')}</span>
              </div>
            </div>

            {/* MB Bank Beneficiary Card */}
            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-4 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-slate-300 font-bold">
                <QrCode className="w-4 h-4 text-red-500" />
                <span>{t('footer.paymentTitle')}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">{t('footer.bankLabel')}</span>
                <span className="font-semibold text-white">MB Bank (Military Bank)</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">{t('footer.accountNoLabel')}</span>
                <span className="font-mono font-bold text-orange-400">0002090671521</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">{t('footer.beneficiaryLabel')}</span>
                <span className="font-bold text-white uppercase">HOANG QUOC DUY</span>
              </div>
            </div>
          </div>

          {/* Col 2: Quick Links */}
          <div className="space-y-3.5">
            <h4 className="text-white font-bold text-xs uppercase tracking-wider">
              {t('footer.quickLinksTitle')}
            </h4>
            <div className="grid grid-cols-1 gap-1.5">
              {[
                { label: t('footer.links.squadRosters'), path: '/players' },
                { label: t('footer.links.courtBooking'), path: '/services/court-booking' },
                { label: t('footer.links.training'), path: '/services/training-scrimmage' },
                { label: t('footer.links.tournaments'), path: '/tournaments' },
                { label: t('footer.links.feesSchedules'), path: '/pricing' },
                { label: t('footer.links.clubNews'), path: '/news' },
                { label: t('footer.links.joinSquad'), path: '/register' },
              ].map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className="px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.09] hover:border-orange-500/40 text-slate-300 hover:text-white flex items-center justify-between text-xs font-semibold group transition-all duration-200 cursor-pointer"
                >
                  <span>{link.label}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-orange-400 group-hover:translate-x-1 transition-all" />
                </Link>
              ))}
            </div>
          </div>

          {/* Col 3: Verified Operator / Seller Info (online.gov.vn compliance) */}
          <div className="space-y-3.5">
            <h4 className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span>{t('footer.sellerInfoTitle')}</span>
            </h4>

            <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-4 space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Chủ sở hữu / Đại diện
                  </span>
                  <strong className="text-white">Hoàng Quốc Duy</strong>
                  <span className="text-slate-400 block text-[11px]">(DVA Volleyball Club)</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Hash className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Mã số thuế (MST)
                  </span>
                  <strong className="font-mono text-orange-300 tracking-wide">034203006902</strong>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Địa chỉ
                  </span>
                  <span className="text-slate-200">155 Trường Chinh, Thanh Xuân, Hà Nội</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Điện thoại / Zalo
                  </span>
                  <a
                    href="https://zalo.me/0768299329"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono font-bold text-white hover:text-orange-300 transition-colors"
                  >
                    0768 299 329
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Email
                  </span>
                  <a
                    href="mailto:quocduyhoang42@gmail.com"
                    className="text-slate-200 hover:text-orange-300 transition-colors break-all"
                  >
                    quocduyhoang42@gmail.com
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Col 4: Interactive Arena Map (aligned right on same row) */}
          <div className="space-y-3">
            <h4 className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-orange-500" />
              <span>{t('footer.arenaMapTitle')}</span>
            </h4>

            {/* Embedded interactive map container */}
            <div className="w-full h-52 rounded-2xl border border-white/15 bg-[#0B0D12]/80 p-1 overflow-hidden relative shadow-inner">
              <a
                href="https://maps.google.com/?q=155+Truong+Chinh+Thanh+Xuan+Hanoi"
                target="_blank"
                rel="noreferrer"
                className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#0B0D12]/85 border border-white/20 hover:bg-white/15 text-[11px] font-bold text-white transition-colors"
              >
                <span>Mở trong Maps</span>
                <ExternalLink className="w-3 h-3 text-orange-400" />
              </a>
              <iframe
                title="DVA Sports Arena Location"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3579.4279507469305!2d105.8314439750799!3d20.995316580645632!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3135ac636fc82dd9%3A0xddf37bc4f391daff!2zTmjDoCB0aGkgxJHhuqV1IELDs25nIGNodXnhu4FuIFRow7RuZyBUaW4!5e1!3m2!1svi!2s!4v1792692619456!5m2!1svi!2s" 
                width="100%"
                height="100%"
                className="rounded-xl"
                style={{ border: 0, filter: 'grayscale(0.2) contrast(1.1) invert(0.9) hue-rotate(180deg)' }}
                allowFullScreen={false}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="text-[11px] text-slate-400 text-center">
              155 Trường Chinh, Thanh Xuân, Hà Nội
            </div>
          </div>

        </div>

        {/* Legal & Policies Navigation Bar (online.gov.vn required links) */}
        <nav
          aria-label="Chính sách và Quy định"
          className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] px-4 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-white font-bold text-xs uppercase tracking-wider shrink-0">
            <FileText className="w-4 h-4 text-orange-400 shrink-0" />
            <span>{t('footer.policiesTitle')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FOOTER_POLICY_LINKS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className="px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] hover:border-orange-500/40 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            {t('footer.copyright', { year: new Date().getFullYear() })} · MST: <span className="font-mono text-slate-400">034203006902</span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span>·</span>
            <span>Taraflex Pro Elite</span>
            <span>·</span>
            <span>Mikasa V200W</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
