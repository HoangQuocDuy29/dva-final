import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Reveal } from '../ui/Reveal';
import {
  FileText,
  CreditCard,
  Truck,
  ShieldCheck,
  RotateCcw,
  Tag,
  Building2,
  MapPin,
  Phone,
  Mail,
  Hash,
  Lock,
  Scale,
} from 'lucide-react';

export const POLICY_NAV_ITEMS = [
  { path: '/pricing', label: 'Bảng giá dịch vụ', shortLabel: 'Bảng giá', icon: Tag },
  { path: '/policies/payment', label: 'Chính sách thanh toán', shortLabel: 'Thanh toán', icon: CreditCard },
  { path: '/policies/delivery', label: 'Giao nhận & cung ứng', shortLabel: 'Giao nhận', icon: Truck },
  { path: '/policies/warranty', label: 'Chính sách bảo hành', shortLabel: 'Bảo hành', icon: ShieldCheck },
  { path: '/policies/refund', label: 'Đổi trả & hoàn tiền', shortLabel: 'Hoàn tiền', icon: RotateCcw },
  { path: '/policies/privacy', label: 'Bảo mật thông tin', shortLabel: 'Bảo mật', icon: Lock },
  { path: '/policies/terms', label: 'Điều kiện giao dịch chung', shortLabel: 'Điều kiện GD', icon: Scale },
] as const;

interface LegalPolicyLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  documentTitle: string;
  updatedLabel?: string;
  bannerSlot?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared single-layer frosted-glass layout for /pricing and /policies/* (online.gov.vn compliance).
 * Strictly follows GPU single-layer rule: bg-white/[0.04] backdrop-blur-md border border-white/[0.08].
 */
export const LegalPolicyLayout: React.FC<LegalPolicyLayoutProps> = ({
  badge,
  title,
  subtitle,
  documentTitle,
  updatedLabel = 'Áp dụng công khai · Hồ sơ online.gov.vn',
  bannerSlot,
  children,
}) => {
  const { pathname } = useLocation();

  useEffect(() => {
    const prev = document.title;
    document.title = `${documentTitle} | DVA Volleyball Club`;
    return () => {
      document.title = prev;
    };
  }, [documentTitle]);

  return (
    <div className="min-h-screen bg-[#0B0D12] text-white py-10 sm:py-14">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header Card */}
        <header className="rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 text-[11px] font-black uppercase tracking-wider">
              <FileText className="w-3.5 h-3.5" />
              <span>{badge}</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400">{updatedLabel}</span>
          </div>

          <div className="space-y-2">
            <h1 className="font-heading font-black text-2xl sm:text-4xl text-white tracking-tight">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              {subtitle}
            </p>
          </div>

          {/* Quick Cross-Navigation across Pricing & 4 Policy pages */}
          <nav aria-label="Điều hướng chính sách và bảng giá" className="pt-3 border-t border-white/[0.08] flex flex-wrap gap-2">
            {POLICY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition-colors ${
                    isActive
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-white/[0.04] border-white/[0.08] text-slate-300 hover:text-white hover:bg-white/[0.09]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Optional Commerce Pause Banner slot */}
        {bannerSlot}

        {/* Main Policy / Pricing Content */}
        <Reveal className="space-y-6">{children}</Reveal>

        {/* Verified Operator / Seller Legal Identity Block */}
        <Reveal delay={70}>
        <section
          aria-label="Thông tin đơn vị vận hành và người bán"
          className="rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-6 sm:p-7 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-orange-400">
            <Building2 className="w-4 h-4 shrink-0" />
            <span>Thông tin đơn vị vận hành / Người bán</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-[11px]">Chủ sở hữu / Đại diện</span>
                <strong className="text-white">Hoàng Quốc Duy (DVA Volleyball Club)</strong>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Hash className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-[11px]">Mã số thuế (MST)</span>
                <strong className="text-orange-300 font-mono">034203006902</strong>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-[11px]">Địa chỉ giao dịch &amp; sân tập</span>
                <strong className="text-white">155 Trường Chinh, Thanh Xuân, Hà Nội</strong>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-[11px]">Điện thoại / Zalo hỗ trợ</span>
                <a href="https://zalo.me/0768299329" target="_blank" rel="noreferrer" className="font-mono font-bold text-white hover:text-orange-300 transition-colors">
                  0768 299 329
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-400 block text-[11px]">Email liên hệ &amp; giải quyết khiếu nại</span>
                <a href="mailto:quocduyhoang42@gmail.com" className="font-semibold text-white hover:text-orange-300 transition-colors">
                  quocduyhoang42@gmail.com
                </a>
              </div>
            </div>
          </div>
        </section>
        </Reveal>
      </div>
    </div>
  );
};
