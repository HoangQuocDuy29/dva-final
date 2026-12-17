import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Users,
  Dumbbell,
  ShoppingBag,
  CheckCircle2,
  ArrowRight,
  Wrench,
} from 'lucide-react';
import { LegalPolicyLayout } from '../components/layout/LegalPolicyLayout';
import { CommercePauseBanner } from '../components/common/CommercePauseBanner';
import { useSystemStatus } from '../context/SystemStatusContext';

const GLASS_SECTION =
  'rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-6 sm:p-7 space-y-5';

const PausedActionBadge: React.FC = () => (
  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
    <Wrench className="w-3.5 h-3.5 shrink-0" />
    <span>Đang bảo trì · Tạm dừng mở bán</span>
  </span>
);

export const PricingPage: React.FC = () => {
  const { commercePaused } = useSystemStatus();

  return (
    <LegalPolicyLayout
      badge="Bảng giá công khai"
      title="Bảng Giá Dịch Vụ & Sản Phẩm CLB DVA"
      subtitle="Biểu phí niêm yết minh bạch bằng đồng Việt Nam (VNĐ) cho dịch vụ thuê sân bóng chuyền trong nhà, ghép đội giao lưu (Open & Full Team Scrimmage), huấn luyện Coaching và trang phục/phụ kiện tại DVA Shop."
      documentTitle="Bảng giá dịch vụ"
      bannerSlot={<CommercePauseBanner />}
    >
      {/* 1. Giá thuê sân */}
      <section className={GLASS_SECTION}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <h2 className="font-heading font-black text-lg sm:text-xl text-white">
                1. Dịch Vụ Thuê Sân Bóng Chuyền Trong Nhà
              </h2>
              <p className="text-xs text-slate-400">
                Áp dụng đặt lịch theo khung giờ cố định (tối thiểu 1,5 giờ/ca)
              </p>
            </div>
          </div>

          {commercePaused ? (
            <PausedActionBadge />
          ) : (
            <Link
              to="/services/court-booking"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-red-600 to-orange-500 hover:brightness-110 text-white text-xs font-extrabold transition-all shrink-0"
            >
              <span>Đặt sân trực tuyến</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-slate-400 uppercase text-[11px]">
                <th className="py-3 pr-4">Cụm sân / Hạng mục</th>
                <th className="py-3 px-4">Địa điểm &amp; Tiêu chuẩn</th>
                <th className="py-3 pl-4 text-right">Đơn giá niêm yết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-slate-200">
              <tr>
                <td className="py-3.5 pr-4 font-bold text-white">BTL Thong Tin Court (Sân A / Sân B)</td>
                <td className="py-3.5 px-4 text-slate-300">
                  155 Trường Chinh, Thanh Xuân, Hà Nội · Thảm Taraflex Pro Elite, đèn chuẩn thi đấu
                </td>
                <td className="py-3.5 pl-4 text-right font-mono font-black text-amber-400 whitespace-nowrap">
                  550.000 đ / giờ
                </td>
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-slate-200">Tiện ích đi kèm mặc định</td>
                <td className="py-3.5 px-4 text-slate-300">
                  Mượn miễn phí 01 bóng thi đấu Mikasa V200W, hệ thống đèn chiếu sáng &amp; quạt làm mát
                </td>
                <td className="py-3.5 pl-4 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                  Miễn phí
                </td>
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-slate-200">Dịch vụ cộng thêm (Add-ons tùy chọn)</td>
                <td className="py-3.5 px-4 text-slate-300">
                  Nước khoáng, thùng bóng tập Mikasa, hoặc trọng tài điều khiển trận đấu (nếu đặt thêm)
                </td>
                <td className="py-3.5 pl-4 text-right font-mono text-slate-300 whitespace-nowrap">
                  Hiển thị rõ khi đặt
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Open Scrimmage & Full Team Scrimmage */}
      <section className={GLASS_SECTION}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 className="font-heading font-black text-lg sm:text-xl text-white">
                2. Gói Open Scrimmage &amp; Full Team Scrimmage
              </h2>
              <p className="text-xs text-slate-400">
                Giao lưu cọ xát phân hạng chuẩn USAV · Cố định vị trí &amp; đảm bảo chất lượng chuyên môn
              </p>
            </div>
          </div>

          {commercePaused ? (
            <PausedActionBadge />
          ) : (
            <Link
              to="/services/training-scrimmage"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-xs font-extrabold transition-colors shrink-0"
            >
              <span>Xem lịch &amp; gói Scrimmage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-300">Open Scrimmage</span>
            <h3 className="font-heading font-extrabold text-base text-white">Drop-in / Ghép Ca Lẻ</h3>
            <p className="font-mono font-black text-xl text-amber-400">70.000 – 100.000 đ</p>
            <p className="text-[11px] text-slate-400">/ người / buổi (Junior &amp; Senior theo cấp độ USAV)</p>
            <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-white/[0.06]">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Sân thảm trong nhà 155 Trường Chinh</span></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Đảm bảo đủ đội hình &amp; vị trí thi đấu</span></li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-orange-300">Monthly Pass</span>
            <h3 className="font-heading font-extrabold text-base text-white">Gói Scrimmage Tháng</h3>
            <p className="font-mono font-black text-xl text-amber-400">840.000 đ</p>
            <p className="text-[11px] text-slate-400">/ người / tháng (Giữ suất cố định toàn bộ ca trong tháng)</p>
            <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-white/[0.06]">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Ưu tiên phân bổ vị trí chuyên môn (OH/OP/MB/S/L)</span></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Hỗ trợ ghi hình trận đấu &amp; góp ý chiến thuật</span></li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">Full Team Scrimmage</span>
            <h3 className="font-heading font-extrabold text-base text-white">Giao Hữu Nguyên Đội (6v6)</h3>
            <p className="font-mono font-black text-xl text-amber-400">400.000 – 600.000 đ</p>
            <p className="text-[11px] text-slate-400">/ đội / buổi (tùy khung giờ &amp; cấp độ đội đối kháng)</p>
            <ul className="space-y-1.5 text-xs text-slate-300 pt-2 border-t border-white/[0.06]">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Sắp xếp kèo cân trình độ với đội hình DVA Senior/Junior</span></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" /><span>Giao lưu lành mạnh, đúng giờ, bóng Mikasa V200W</span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Coaching & 4. Shop */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className={GLASS_SECTION}>
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3.5">
            <Dumbbell className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-heading font-black text-lg text-white">
              3. Huấn Luyện &amp; Đào Tạo (Coaching)
            </h2>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Lớp kỹ thuật nhóm (Cơ bản – Nâng cao)</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">Từ 150.000 đ / buổi</strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Huấn luyện cá nhân 1-on-1 Private Coaching</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">Từ 500.000 đ / buổi</strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Lệ phí kiểm tra trình độ Try-Out CLB</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">100.000 đ / lượt</strong>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Học phí cụ thể theo từng khóa học và số buổi được hiển thị chi tiết trên từng gói trước khi khách hàng xác nhận đăng ký.
            </p>
          </div>

          <div className="pt-1">
            {commercePaused ? (
              <PausedActionBadge />
            ) : (
              <Link
                to="/services/training-scrimmage"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-400 hover:text-amber-300 transition-colors"
              >
                <span>Xem chi tiết các khóa Coaching</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </section>

        <section className={GLASS_SECTION}>
          <div className="flex items-center gap-2.5 border-b border-white/[0.08] pb-3.5">
            <ShoppingBag className="w-5 h-5 text-rose-400 shrink-0" />
            <h2 className="font-heading font-black text-lg text-white">
              4. DVA Shop (Trang Phục &amp; Phụ Kiện)
            </h2>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Áo đấu CLB DVA (Sát nách / Cộc tay, hỗ trợ in tên &amp; số)</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">250.000 – 450.000 đ</strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Bó gối bảo vệ &amp; tất bóng chuyền chuyên dụng</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">80.000 – 350.000 đ</strong>
            </div>
            <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
              <span>Phụ kiện luyện tập &amp; bóng thi đấu chính hãng</span>
              <strong className="font-mono text-amber-400 whitespace-nowrap">Theo giá niêm yết SP</strong>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Giá từng sản phẩm được công khai rõ ràng trên trang DVA Shop (chưa bao gồm phí vận chuyển ngoại tỉnh nếu khách chọn giao hàng tận nơi).
            </p>
          </div>

          <div className="pt-1">
            {commercePaused ? (
              <PausedActionBadge />
            ) : (
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-orange-400 hover:text-orange-300 transition-colors"
              >
                <span>Xem danh mục DVA Shop</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </section>
      </div>
    </LegalPolicyLayout>
  );
};
