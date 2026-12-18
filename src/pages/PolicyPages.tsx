import React from 'react';
import {
  CreditCard,
  QrCode,
  CheckCircle2,
  Truck,
  MapPin,
  Clock,
  ShieldCheck,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Lock,
  Scale,
  Users,
  FileCheck2,
} from 'lucide-react';
import { LegalPolicyLayout } from '../components/layout/LegalPolicyLayout';

const GLASS_CARD =
  'rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-6 sm:p-7 space-y-4';

export const PaymentPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Chính sách thanh toán"
    title="Chính Sách Thanh Toán"
    subtitle="Quy định phương thức thanh toán, tài khoản thụ hưởng chính thức, quy trình đối soát đơn hàng và xuất chứng từ điện tử tại DVA Volleyball Club."
    documentTitle="Chính sách thanh toán"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <QrCode className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Phương Thức Thanh Toán Chấp Nhận
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        DVA Volleyball Club áp dụng phương thức thanh toán <strong className="text-white">chuyển khoản ngân hàng trực tiếp / quét mã VietQR</strong> về duy nhất tài khoản chính thức của Chủ sở hữu website. Website không lưu trữ thông tin thẻ tín dụng, mật khẩu ngân hàng hay mã OTP của khách hàng.
      </p>
      <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block text-[11px]">Ngân hàng thụ hưởng</span>
          <strong className="text-white">MB Bank (Ngân hàng Quân đội)</strong>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Số tài khoản</span>
          <strong className="text-amber-400 font-mono text-sm">0002090671521</strong>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Chủ tài khoản</span>
          <strong className="text-white uppercase">HOANG QUOC DUY</strong>
        </div>
      </div>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <CreditCard className="w-5 h-5 text-sky-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Quy Trình Thanh Toán &amp; Xác Nhận Đơn
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Tạo mã thanh toán VietQR tự động:</strong> Sau khi chọn dịch vụ (đặt sân, đăng ký Scrimmage/Coaching hoặc đặt mua sản phẩm DVA Shop), hệ thống sinh mã VietQR kèm số tiền chính xác và <strong className="text-white">nội dung chuyển khoản định danh</strong> (ví dụ: <code className="text-amber-300">DVA BTL ...</code>, <code className="text-amber-300">DVA SHOP ...</code>).
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Thời gian giữ chỗ tạm thời:</strong> Đơn đặt sân được giữ chỗ tạm thời trong <strong className="text-white">15 phút</strong> để khách hoàn tất chuyển khoản. Quá thời hạn trên mà chưa ghi nhận giao dịch, hệ thống tự động giải phóng khung giờ.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Xác nhận &amp; đối soát:</strong> Khi tiền vào tài khoản hợp lệ, hệ thống cập nhật trạng thái <strong className="text-emerald-300">ĐÃ THANH TOÁN (PAID)</strong> và gửi Email xác nhận đơn hàng / biên nhận điện tử tới địa chỉ email khách hàng đã đăng ký.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          3. Xuất Chứng Từ &amp; Hỗ Trợ Sự Cố Giao Dịch
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        Khách hàng có nhu cầu nhận xác nhận thanh toán / phiếu thu điện tử vui lòng liên hệ Zalo <strong className="text-white font-mono">0768 299 329</strong> hoặc Email <strong className="text-white">quocduyhoang42@gmail.com</strong> kèm mã đơn hàng. Trường hợp chuyển khoản nhầm cú pháp hoặc thiếu/thừa số tiền, DVA hỗ trợ đối soát thủ công trong vòng 30 phút (khung giờ 06:00 – 21:30 hàng ngày).
      </p>
    </section>
  </LegalPolicyLayout>
);

export const DeliveryPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Chính sách giao nhận"
    title="Chính Sách Giao Nhận & Cung Ứng Dịch Vụ"
    subtitle="Quy định thời gian xác nhận suất sân, suất tập luyện/Scrimmage và quy trình giao nhận phụ kiện, trang phục thể thao đặt mua tại DVA Volleyball Club."
    documentTitle="Chính sách giao nhận & cung ứng dịch vụ"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <Clock className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Cung Ứng Dịch Vụ Sân Bãi, Scrimmage &amp; Coaching
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Thời gian xác nhận suất:</strong> Ngay sau khi nhận được thanh toán hợp lệ, DVA xác nhận lịch sân / suất chơi Scrimmage / lịch tập Coaching qua Email hoặc Zalo trong vòng <strong className="text-white">05 – 15 phút</strong> (khung giờ 06:00 – 21:30 mỗi ngày).
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Địa điểm cung ứng dịch vụ:</strong> Cụm sân BTL Thông Tin — <strong className="text-white">155 Trường Chinh, Thanh Xuân, Hà Nội</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Check-in vào sân:</strong> Khách hàng xuất trình mã đặt sân / Email xác nhận hoặc đọc số điện thoại đăng ký cho quản lý sân trước giờ chơi 10 phút để nhận sân và bóng thi đấu.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <Truck className="w-5 h-5 text-sky-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Giao Nhận Sản Phẩm Vật Lý (DVA Shop)
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-white">
            <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Nhận trực tiếp tại sân (Court Pick-up)</span>
          </div>
          <p className="leading-relaxed">
            Miễn phí vận chuyển. Nhận trực tiếp tại <strong className="text-white">155 Trường Chinh, Thanh Xuân, Hà Nội</strong> trong các ca sinh hoạt CLB (17:30 – 21:30) hoặc theo lịch hẹn qua Zalo <span className="font-mono text-white">0768 299 329</span>.
          </p>
        </div>

        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-white">
            <Truck className="w-4 h-4 text-orange-400 shrink-0" />
            <span>Giao hàng tận nơi (Home Delivery)</span>
          </div>
          <p className="leading-relaxed">
            Giao qua đơn vị vận chuyển toàn quốc. Nội thành Hà Nội: <strong className="text-white">1 – 2 ngày làm việc</strong>; các tỉnh/thành khác: <strong className="text-white">2 – 5 ngày làm việc</strong>. Phí vận chuyển được thông báo cụ thể trước khi gửi hàng.
          </p>
        </div>
      </div>

      <p className="text-xs text-slate-400 leading-relaxed pt-1">
        * Lưu ý với áo đấu đặt in tên/số cá nhân hóa (Custom Print): thời gian hoàn thiện in ấn từ <strong className="text-slate-200">3 – 5 ngày làm việc</strong> trước khi bàn giao tại sân hoặc gửi đơn vị vận chuyển. Khách hàng có quyền đồng kiểm ngoại quan gói hàng khi nhận.
      </p>
    </section>
  </LegalPolicyLayout>
);

export const WarrantyPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Chính sách bảo hành"
    title="Chính Sách Bảo Hành Sản Phẩm & Cam Kết Dịch Vụ"
    subtitle="Quy định phạm vi bảo hành đối với trang phục, phụ kiện thể thao tại DVA Shop và tiêu chuẩn cam kết chất lượng sân bãi, buổi tập tại DVA Volleyball Club."
    documentTitle="Chính sách bảo hành"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Bảo Hành Sản Phẩm Vật Lý (DVA Shop)
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Thời hạn bảo hành:</strong> Áp dụng bảo hành <strong className="text-white">07 ngày</strong> (đổi mới 1-1) đối với lỗi sản xuất trên bó gối, tất, phụ kiện; và <strong className="text-white">30 ngày</strong> đối với lỗi đường may, bong tróc hình in logo/tên/số trên áo thi đấu DVA.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Điều kiện tiếp nhận bảo hành:</strong> Sản phẩm được mua chính thức từ DVA Volleyball Club (có mã đơn hàng / số điện thoại mua hàng) và lỗi phát sinh do kỹ thuật sản xuất hoặc in ấn từ nhà cung cấp.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Trường hợp từ chối bảo hành:</strong> Hư hỏng do sử dụng sai hướng dẫn (giặt nước nóng, dùng chất tẩy mạnh, ủi nhiệt trực tiếp lên hình in decal), rách/trầy xước do va chạm mạnh trong quá trình thi đấu hoặc hao mòn tự nhiên.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <CheckCircle2 className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Cam Kết Chất Lượng Sân Bãi &amp; Dịch Vụ
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Đảm bảo giao đúng sân, đúng khung giờ đã xác nhận, đầy đủ hệ thống chiếu sáng, lưới tiêu chuẩn, quạt làm mát và 01 bóng thi đấu chuẩn Mikasa V200W.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Trường hợp phát sinh sự cố kỹ thuật đột xuất từ phía sân (mất điện, hỏng lưới/sàn, bảo trì khẩn cấp) làm gián đoạn buổi chơi, DVA cam kết <strong className="text-white">bù giờ tương ứng, đổi sang ca khác hoặc hoàn tiền 100%</strong> phần thời gian bị ảnh hưởng.
          </span>
        </li>
      </ul>
    </section>
  </LegalPolicyLayout>
);

export const RefundPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Chính sách đổi trả & hoàn tiền"
    title="Chính Sách Đổi Trả, Bảo Lưu & Hoàn Tiền"
    subtitle="Quy định minh bạch về việc hủy lịch, bảo lưu số dư (ROLLOVER), hoàn tiền 100% khi đầy chỗ (Full Slot), đổi trả hàng hóa và thời gian xử lý hoàn tiền."
    documentTitle="Chính sách đổi trả & hoàn tiền"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <RefreshCw className="w-5 h-5 text-sky-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Quy Định Hủy Lịch &amp; Bảo Lưu Số Dư (ROLLOVER / CREDIT)
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Báo hủy/đổi lịch sớm (trước giờ chơi tối thiểu 12 giờ với Scrimmage/Coaching hoặc 24 giờ với Thuê sân):</strong> Khách hàng được hỗ trợ chuyển đổi sang khung giờ còn trống khác hoặc <strong className="text-emerald-300">bảo lưu 100% số tiền đã đóng (ROLLOVER / CREDITED)</strong> để cấn trừ trực tiếp cho buổi tiếp theo (thời hạn sử dụng bảo lưu trong 30 ngày).
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Báo hủy sát giờ (dưới 12 giờ) hoặc vắng mặt không báo trước (No-show):</strong> Rất tiếc CLB không thể hoàn tiền hay bảo lưu do suất sân / suất thi đấu đã được khóa riêng cho khách hàng.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <RotateCcw className="w-5 h-5 text-emerald-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Cam Kết Hoàn Tiền 100% Khi Đầy Chỗ (Full Slot) Hoặc Lỗi CLB
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Trường hợp Full Slot:</strong> Nếu khách hàng đã chuyển khoản giữ chỗ nhưng ca Scrimmage/Training hoặc khung giờ sân đã kín chỗ trước đó, hệ thống sẽ gửi thông báo kèm đường dẫn yêu cầu hoàn tiền và DVA thực hiện <strong className="text-emerald-300">hoàn tiền 100%</strong> số tiền khách đã chuyển (hoặc bảo lưu nếu khách đồng ý).
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Sự kiện / buổi tập bị hủy bởi CLB:</strong> Hoàn tiền 100% hoặc bảo lưu toàn bộ phí đã đóng theo lựa chọn của khách hàng.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          3. Đổi Trả Sản Phẩm DVA Shop &amp; Thời Gian Xử Lý Hoàn Tiền
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Đổi trả sản phẩm vật lý:</strong> Hỗ trợ đổi size hoặc đổi sản phẩm mới trong vòng <strong className="text-white">07 ngày</strong> kể từ ngày nhận hàng với điều kiện sản phẩm còn nguyên tem mác, chưa qua giặt/sử dụng. Áo đã in tên &amp; số cá nhân hóa không áp dụng đổi trả theo nhu cầu cá nhân (chỉ đổi mới hoặc hoàn 100% nếu DVA in sai nội dung hoặc sản phẩm lỗi).
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Phương thức &amp; thời gian hoàn tiền:</strong> Tiền được hoàn trực tiếp qua chuyển khoản ngân hàng về đúng số tài khoản khách hàng cung cấp (qua biểu mẫu hoàn tiền trên website hoặc Zalo <span className="font-mono text-white">0768 299 329</span>) trong vòng <strong className="text-white">01 – 03 ngày làm việc</strong> kể từ khi hai bên xác nhận yêu cầu hoàn tiền hợp lệ.
          </span>
        </li>
      </ul>
    </section>
  </LegalPolicyLayout>
);

export const PrivacyPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Bảo mật thông tin"
    title="Chính Sách Bảo Mật Thông Tin Cá Nhân"
    subtitle="Tuân thủ Điều 68 – 73 Nghị định 52/2013/NĐ-CP về bảo vệ thông tin cá nhân của người tiêu dùng trong hoạt động thương mại điện tử tại DVA Volleyball Club."
    documentTitle="Chính sách bảo mật thông tin cá nhân"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <Lock className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Mục Đích &amp; Phạm Vi Thu Thập Thông Tin
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        DVA Volleyball Club chỉ thu thập các thông tin cần thiết mà khách hàng chủ động cung cấp khi đặt sân, đăng ký Scrimmage/Coaching, ứng tuyển thành viên hoặc đặt mua sản phẩm tại DVA Shop, bao gồm: <strong className="text-white">Họ và tên, Số điện thoại / Zalo, Địa chỉ Email, Địa chỉ nhận hàng</strong> (nếu chọn giao tận nơi) và thông số kỹ năng/kích cỡ áo (nếu khách hàng yêu cầu).
      </p>
      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        Website <strong className="text-white">không thu thập hay lưu trữ</strong> số thẻ ngân hàng, mật khẩu tài khoản ngân hàng hoặc mã OTP của khách hàng.
      </p>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <Users className="w-5 h-5 text-sky-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Phạm Vi Sử Dụng, Lưu Trữ &amp; Đối Tượng Tiếp Cận
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Phạm vi sử dụng:</strong> Xác nhận lịch sân/suất tập/đơn hàng, gửi Email biên nhận &amp; hướng dẫn vào sân, hỗ trợ bảo lưu/hoàn tiền và giải quyết khiếu nại. Tuyệt đối không bán, cho thuê hoặc chia sẻ dữ liệu khách hàng cho bên thứ ba vì mục đích thương mại.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Thời gian lưu trữ:</strong> Dữ liệu cá nhân được lưu trữ an toàn trên hệ thống cơ sở dữ liệu bảo mật cho đến khi hoàn thành mục đích cung ứng dịch vụ hoặc cho đến khi khách hàng gửi yêu cầu hủy bỏ / xóa dữ liệu.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Đối tượng được tiếp cận:</strong> Ban quản trị DVA Volleyball Club, đơn vị vận chuyển (chỉ nhận Tên, SĐT và Địa chỉ giao hàng khi khách chọn giao tận nơi), và cơ quan nhà nước có thẩm quyền khi có yêu cầu bằng văn bản theo quy định pháp luật.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          3. Quyền Chỉnh Sửa, Xóa Dữ Liệu &amp; Giải Quyết Khiếu Nại
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Phương tiện tiếp cận &amp; chỉnh sửa dữ liệu:</strong> Khách hàng có quyền yêu cầu kiểm tra, cập nhật, điều chỉnh hoặc xóa bỏ thông tin cá nhân bất cứ lúc nào bằng cách liên hệ trực tiếp Zalo <strong className="text-white font-mono">0768 299 329</strong> hoặc Email <strong className="text-white">quocduyhoang42@gmail.com</strong>. DVA xác nhận và xử lý trong vòng <strong className="text-white">24 – 48 giờ làm việc</strong>.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Cơ chế giải quyết khiếu nại về dữ liệu cá nhân:</strong> Mọi phản ánh liên quan đến việc thông tin cá nhân bị sử dụng sai mục đích hoặc phạm vi đã thông báo sẽ được Ban quản trị (Chủ sở hữu <strong className="text-white">Hoàng Quốc Duy</strong> — 155 Trường Chinh, Thanh Xuân, Hà Nội) tiếp nhận và phản hồi chính thức trong vòng <strong className="text-white">03 ngày làm việc</strong>.
          </span>
        </li>
      </ul>
    </section>
  </LegalPolicyLayout>
);

export const TermsPolicyPage: React.FC = () => (
  <LegalPolicyLayout
    badge="Điều kiện giao dịch chung"
    title="Điều Kiện Giao Dịch Chung"
    subtitle="Quy định chung về quy trình đặt lịch, mua hàng, xác nhận giao dịch, quyền và nghĩa vụ của các bên khi sử dụng dịch vụ tại website DVA Volleyball Club."
    documentTitle="Điều kiện giao dịch chung"
  >
    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <FileCheck2 className="w-5 h-5 text-orange-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          1. Quy Trình Giao Kết Giao Dịch Trực Tuyến
        </h2>
      </div>
      <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Bước 1 — Chọn dịch vụ / sản phẩm:</strong> Khách hàng chọn khung giờ sân trống tại BTL Thông Tin (155 Trường Chinh), gói Open/Full Team Scrimmage, khóa Coaching hoặc sản phẩm tại DVA Shop với giá niêm yết công khai bằng VNĐ.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Bước 2 — Kiểm tra, chỉnh sửa &amp; xác nhận đơn:</strong> Trước khi gửi đơn, hệ thống hiển thị đầy đủ thông tin đơn hàng (tên dịch vụ/sản phẩm, thời gian, số lượng, tiện ích cộng thêm nếu có và tổng số tiền thanh toán) để khách hàng rà soát, chỉnh sửa hoặc hủy bỏ trước khi bấm xác nhận.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong className="text-white">Bước 3 — Thanh toán &amp; xác nhận cung ứng:</strong> Khách hàng chuyển khoản/quét mã VietQR về tài khoản chính chủ <strong className="text-white">HOANG QUOC DUY (MB Bank — 0002090671521)</strong> theo đúng cú pháp hiển thị. Giao dịch có hiệu lực ngay khi DVA xác nhận đã nhận thanh toán qua Email/Zalo.
          </span>
        </li>
      </ul>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <Scale className="w-5 h-5 text-sky-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          2. Quyền &amp; Nghĩa Vụ Của Các Bên
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-300">
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2">
          <h3 className="font-bold text-white">Trách nhiệm của DVA Volleyball Club</h3>
          <ul className="space-y-1.5 leading-relaxed">
            <li>• Niêm yết đầy đủ, minh bạch giá dịch vụ, sản phẩm và các chính sách công khai.</li>
            <li>• Bàn giao đúng sân, đúng khung giờ, đúng tiêu chuẩn thiết bị hoặc sản phẩm đã xác nhận.</li>
            <li>• Thực hiện đúng chính sách bảo hành, bảo lưu (ROLLOVER), hoàn tiền 100% khi đầy chỗ hoặc lỗi CLB và bảo mật dữ liệu khách hàng.</li>
          </ul>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2">
          <h3 className="font-bold text-white">Quyền &amp; nghĩa vụ của Khách hàng</h3>
          <ul className="space-y-1.5 leading-relaxed">
            <li>• Cung cấp chính xác thông tin liên hệ (Họ tên, SĐT/Zalo, Email) để nhận xác nhận đơn và hỗ trợ hoàn tiền khi cần.</li>
            <li>• Sử dụng giày thể thao đế sạch chuyên dụng trên thảm sân trong nhà, giữ gìn vệ sinh và kết thúc đúng khung giờ đã đặt.</li>
            <li>• Được quyền rà soát đơn trước khi thanh toán và yêu cầu đổi lịch, bảo lưu, hoàn tiền theo đúng Chính sách công bố.</li>
          </ul>
        </div>
      </div>
    </section>

    <section className={GLASS_CARD}>
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
        <h2 className="font-heading font-black text-lg text-white">
          3. Bất Khả Kháng &amp; Giải Quyết Tranh Chấp
        </h2>
      </div>
      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        Trong trường hợp bất khả kháng (mất điện diện rộng, thiên tai, yêu cầu tạm đóng cửa nhà thi đấu từ cơ quan quản lý), DVA sẽ thông báo sớm nhất để khách hàng lựa chọn đổi lịch miễn phí, bảo lưu hoặc hoàn tiền 100%. Mọi phát sinh hoặc khiếu nại được ưu tiên giải quyết bằng thương lượng thiện chí qua Zalo <strong className="text-white font-mono">0768 299 329</strong> hoặc Email <strong className="text-white">quocduyhoang42@gmail.com</strong> trong vòng <strong className="text-white">03 ngày làm việc</strong>.
      </p>
    </section>
  </LegalPolicyLayout>
);
