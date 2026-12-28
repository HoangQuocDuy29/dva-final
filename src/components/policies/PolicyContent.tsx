import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Lock,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type PolicyKey = 'terms' | 'privacy' | 'refund';
export type PolicyLang = 'vi' | 'en';

export const POLICY_ROUTES: Record<PolicyKey, string> = {
  terms: '/policies/terms',
  privacy: '/policies/privacy',
  refund: '/policies/refund',
};

type PolicyBulletTuple = [lead: string, text: React.ReactNode, isAlert?: boolean];

interface PolicySectionData {
  icon: LucideIcon;
  iconColor: string;
  heading: string;
  paragraphs?: React.ReactNode[];
  bullets?: PolicyBulletTuple[];
  columns?: Array<[title: string, items: string[]]>;
}

export interface PolicyDoc {
  badge: string;
  shortTab: string;
  title: string;
  subtitle: string;
  documentTitle: string;
  sections: PolicySectionData[];
}

const B = ({ children, cls = 'text-white' }: { children: React.ReactNode; cls?: string }) => (
  <strong className={cls}>{children}</strong>
);

export const POLICY_CONTENT: Record<PolicyKey, Record<PolicyLang, PolicyDoc>> = {
  terms: {
    vi: {
      badge: 'Điều kiện giao dịch chung',
      shortTab: 'Điều khoản',
      title: 'Điều Kiện Giao Dịch Chung',
      subtitle: 'Quy định chung về quy trình đặt lịch, mua hàng, xác nhận giao dịch, quyền và nghĩa vụ của các bên khi sử dụng dịch vụ tại website DVA Volleyball Club.',
      documentTitle: 'Điều kiện giao dịch chung',
      sections: [
        {
          icon: FileCheck2,
          iconColor: 'text-orange-400',
          heading: '1. Quy Trình Giao Kết Giao Dịch Trực Tuyến',
          bullets: [
            ['Bước 1 — Chọn dịch vụ / sản phẩm:', 'Khách hàng chọn khung giờ sân trống tại BTL Thông Tin (155 Trường Chinh), gói Open/Full Team Scrimmage, khóa Coaching, đăng ký thành viên/giải đấu hoặc sản phẩm tại DVA Shop với giá niêm yết công khai bằng VNĐ.'],
            ['Bước 2 — Kiểm tra, chỉnh sửa & xác nhận đơn:', 'Trước khi gửi đơn, hệ thống hiển thị đầy đủ thông tin đơn hàng (tên dịch vụ/sản phẩm, thời gian, số lượng, tiện ích cộng thêm nếu có và tổng số tiền thanh toán) để khách hàng rà soát, chỉnh sửa hoặc hủy bỏ trước khi bấm xác nhận.'],
            ['Bước 3 — Thanh toán & xác nhận cung ứng:', <>Khách hàng chuyển khoản/quét mã VietQR về tài khoản chính chủ <B>HOANG QUOC DUY (MB Bank — 0002090671521)</B> theo đúng cú pháp hiển thị. Giao dịch có hiệu lực ngay khi DVA xác nhận đã nhận thanh toán qua Email/Zalo.</>],
          ],
        },
        {
          icon: Scale,
          iconColor: 'text-sky-400',
          heading: '2. Quyền & Nghĩa Vụ Của Các Bên',
          columns: [
            ['Trách nhiệm của DVA Volleyball Club', [
              'Niêm yết đầy đủ, minh bạch giá dịch vụ, sản phẩm và các chính sách công khai.',
              'Bàn giao đúng sân, đúng khung giờ, đúng tiêu chuẩn thiết bị hoặc sản phẩm đã xác nhận.',
              'Thực hiện đúng chính sách bảo hành, bảo lưu (ROLLOVER), hoàn tiền 100% khi đầy chỗ hoặc lỗi CLB và bảo mật dữ liệu khách hàng.',
            ]],
            ['Quyền & nghĩa vụ của Khách hàng', [
              'Cung cấp chính xác thông tin liên hệ (Họ tên, SĐT/Zalo, Email) để nhận xác nhận đơn và hỗ trợ hoàn tiền khi cần.',
              'Sử dụng giày thể thao đế sạch chuyên dụng trên thảm sân trong nhà, giữ gìn vệ sinh, ứng xử văn minh và kết thúc đúng khung giờ đã đặt.',
              'Được quyền rà soát đơn trước khi thanh toán và yêu cầu đổi lịch, bảo lưu, hoàn tiền theo đúng Chính sách công bố.',
            ]],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-emerald-400',
          heading: '3. Bất Khả Kháng & Giải Quyết Tranh Chấp',
          paragraphs: [
            <>Trong trường hợp bất khả kháng (mất điện diện rộng, thiên tai, yêu cầu tạm đóng cửa nhà thi đấu từ cơ quan quản lý), DVA sẽ thông báo sớm nhất để khách hàng lựa chọn đổi lịch miễn phí, bảo lưu hoặc hoàn tiền 100%. Mọi phát sinh hoặc khiếu nại được ưu tiên giải quyết bằng thương lượng thiện chí qua Zalo <B cls="text-white font-mono">0768 299 329</B> hoặc Email <B>quocduyhoang42@gmail.com</B> trong vòng <B>03 ngày làm việc</B>.</>,
          ],
        },
      ],
    },
    en: {
      badge: 'Terms of Use & General Conditions',
      shortTab: 'Terms of Use',
      title: 'Terms of Use & General Transaction Conditions',
      subtitle: 'General rules governing online bookings, registrations, merchandise orders, payment confirmation, and mutual rights & obligations at DVA Volleyball Club.',
      documentTitle: 'Terms of Use',
      sections: [
        {
          icon: FileCheck2,
          iconColor: 'text-orange-400',
          heading: '1. Online Booking & Order Process',
          bullets: [
            ['Step 1 — Select Service or Product:', 'Choose available court slots at BTL Thong Tin (155 Truong Chinh), Open/Full Team Scrimmage sessions, Coaching courses, Club Membership / Tournament registration, or DVA Shop gear at publicly listed VND prices.'],
            ['Step 2 — Review & Confirm Details:', 'Before submission, the system displays a complete summary (service/item, schedule, quantity, selected add-ons, and total payable amount) so you can review, edit, or cancel before confirming.'],
            ['Step 3 — VietQR Payment & Confirmation:', <>Complete bank transfer / VietQR payment to the official account <B>HOANG QUOC DUY (MB Bank — 0002090671521)</B> using the displayed reference code. Your reservation or order is confirmed once verified via Email/Zalo.</>],
          ],
        },
        {
          icon: Scale,
          iconColor: 'text-sky-400',
          heading: '2. Mutual Rights & Responsibilities',
          columns: [
            ['DVA Volleyball Club Responsibilities', [
              'Publish transparent pricing, service specifications, and official club policies.',
              'Deliver the exact booked court, time slot, equipment standard, or ordered merchandise as confirmed.',
              'Honor our warranty, credit rollover, 100% full-slot/club-fault refund commitments, and strict personal data protection.',
            ]],
            ['Member & Customer Obligations', [
              'Provide accurate contact details (Full Name, Phone/Zalo, Email) to receive confirmations, passes, and refund support when needed.',
              'Wear clean non-marking indoor sports shoes on Taraflex courts, maintain sportsmanship, and vacate the court on time.',
              'Review order details prior to payment and request rescheduling, credit rollover, or refunds in accordance with published timelines.',
            ]],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-emerald-400',
          heading: '3. Force Majeure & Dispute Resolution',
          paragraphs: [
            <>In events of force majeure (area power outages, severe weather, or mandatory facility closure by venue authorities), DVA will notify you promptly to offer free rescheduling, 100% credit rollover, or a 100% refund. Any inquiry or dispute is resolved amicably first via Zalo/WhatsApp <B cls="text-white font-mono">0768 299 329</B> or Email <B>quocduyhoang42@gmail.com</B> within <B>03 business days</B>.</>,
          ],
        },
      ],
    },
  },

  privacy: {
    vi: {
      badge: 'Bảo mật thông tin',
      shortTab: 'Bảo mật',
      title: 'Chính Sách Bảo Mật Thông Tin Cá Nhân',
      subtitle: 'Tuân thủ Điều 68 – 73 Nghị định 52/2013/NĐ-CP về bảo vệ thông tin cá nhân của người tiêu dùng trong hoạt động thương mại điện tử tại DVA Volleyball Club.',
      documentTitle: 'Chính sách bảo mật thông tin cá nhân',
      sections: [
        {
          icon: Lock,
          iconColor: 'text-orange-400',
          heading: '1. Mục Đích & Phạm Vi Thu Thập Thông Tin',
          paragraphs: [
            <>DVA Volleyball Club chỉ thu thập các thông tin cần thiết mà khách hàng chủ động cung cấp khi đặt sân, đăng ký Scrimmage/Coaching, ứng tuyển thành viên, đăng ký giải đấu hoặc đặt mua sản phẩm tại DVA Shop, bao gồm: <B>Họ và tên, Số điện thoại / Zalo, Địa chỉ Email, Địa chỉ nhận hàng</B> (nếu chọn giao tận nơi) và thông số kỹ năng/kích cỡ áo (nếu khách hàng yêu cầu).</>,
            <>Website <B>không thu thập hay lưu trữ</B> số thẻ ngân hàng, mật khẩu tài khoản ngân hàng hoặc mã OTP của khách hàng.</>,
          ],
        },
        {
          icon: Users,
          iconColor: 'text-sky-400',
          heading: '2. Phạm Vi Sử Dụng, Lưu Trữ & Đối Tượng Tiếp Cận',
          bullets: [
            ['Phạm vi sử dụng:', 'Xác nhận lịch sân/suất tập/đơn hàng, gửi Email biên nhận & hướng dẫn vào sân, hỗ trợ bảo lưu/hoàn tiền và giải quyết khiếu nại. Tuyệt đối không bán, cho thuê hoặc chia sẻ dữ liệu khách hàng cho bên thứ ba vì mục đích thương mại.'],
            ['Thời gian lưu trữ:', 'Dữ liệu cá nhân được lưu trữ an toàn trên hệ thống cơ sở dữ liệu bảo mật cho đến khi hoàn thành mục đích cung ứng dịch vụ hoặc cho đến khi khách hàng gửi yêu cầu hủy bỏ / xóa dữ liệu.'],
            ['Đối tượng được tiếp cận:', 'Ban quản trị DVA Volleyball Club, đơn vị vận chuyển (chỉ nhận Tên, SĐT và Địa chỉ giao hàng khi khách chọn giao tận nơi), và cơ quan nhà nước có thẩm quyền khi có yêu cầu bằng văn bản theo quy định pháp luật.'],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-emerald-400',
          heading: '3. Quyền Chỉnh Sửa, Xóa Dữ Liệu & Giải Quyết Khiếu Nại',
          bullets: [
            ['Phương tiện tiếp cận & chỉnh sửa dữ liệu:', <>Khách hàng có quyền yêu cầu kiểm tra, cập nhật, điều chỉnh hoặc xóa bỏ thông tin cá nhân bất cứ lúc nào bằng cách liên hệ trực tiếp Zalo <B cls="text-white font-mono">0768 299 329</B> hoặc Email <B>quocduyhoang42@gmail.com</B>. DVA xác nhận và xử lý trong vòng <B>24 – 48 giờ làm việc</B>.</>],
            ['Cơ chế giải quyết khiếu nại về dữ liệu cá nhân:', <>Mọi phản ánh liên quan đến việc thông tin cá nhân bị sử dụng sai mục đích hoặc phạm vi đã thông báo sẽ được Ban quản trị (Chủ sở hữu <B>Hoàng Quốc Duy</B> — 155 Trường Chinh, Thanh Xuân, Hà Nội) tiếp nhận và phản hồi chính thức trong vòng <B>03 ngày làm việc</B>.</>],
          ],
        },
      ],
    },
    en: {
      badge: 'Privacy Policy',
      shortTab: 'Privacy Policy',
      title: 'Personal Data & Privacy Policy',
      subtitle: 'Compliant with Articles 68–73 of Decree 52/2013/ND-CP on consumer personal data protection across all bookings, memberships, tournaments, and orders at DVA Volleyball Club.',
      documentTitle: 'Privacy Policy',
      sections: [
        {
          icon: Lock,
          iconColor: 'text-orange-400',
          heading: '1. Purpose & Scope of Data Collection',
          paragraphs: [
            <>DVA Volleyball Club only collects essential information voluntarily submitted when booking courts, enrolling in Scrimmage/Coaching, applying for Club Membership, registering for Tournaments, or ordering from DVA Shop: <B>Full Name, Phone / Zalo / WhatsApp, Email Address, Delivery Address</B> (for home delivery orders), and athletic profile / jersey size metrics where applicable.</>,
            <>Our platform <B>never collects or stores</B> bank card numbers, online banking passwords, or OTP codes.</>,
          ],
        },
        {
          icon: Users,
          iconColor: 'text-sky-400',
          heading: '2. Data Usage, Retention & Authorized Access',
          bullets: [
            ['Permitted Usage:', 'Confirming court reservations, sessions, passes, and orders; sending confirmation emails & venue directions; processing rollovers/refunds; and providing member support. We strictly never sell, rent, or trade your personal data to third parties.'],
            ['Data Retention:', 'Personal records are stored securely in our access-controlled database only as long as necessary to fulfill services or until you request deletion.'],
            ['Authorized Access:', 'Restricted to DVA Volleyball Club administrators, shipping couriers (Name, Phone, and Shipping Address only when home delivery is requested), and competent legal authorities when required by law.'],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-emerald-400',
          heading: '3. Access, Correction, Deletion & Privacy Inquiries',
          bullets: [
            ['Updating or Deleting Your Data:', <>You may request to inspect, update, correct, or permanently delete your personal data at any time via Zalo/WhatsApp <B cls="text-white font-mono">0768 299 329</B> or Email <B>quocduyhoang42@gmail.com</B>. Requests are processed within <B>24 – 48 business hours</B>.</>],
            ['Privacy Complaint Resolution:', <>Any concern regarding improper use of personal data is handled directly by Club Management (Owner <B>Hoang Quoc Duy</B> — 155 Truong Chinh, Thanh Xuan, Hanoi) with an official response within <B>03 business days</B>.</>],
          ],
        },
      ],
    },
  },

  refund: {
    vi: {
      badge: 'Chính sách đổi trả & hoàn tiền',
      shortTab: 'Hoàn / Hủy',
      title: 'Chính Sách Đổi Trả, Bảo Lưu & Hoàn Tiền',
      subtitle: 'Quy định minh bạch về việc hủy lịch, bảo lưu số dư (ROLLOVER), hoàn tiền 100% khi đầy chỗ (Full Slot), đổi trả hàng hóa và thời gian xử lý hoàn tiền.',
      documentTitle: 'Chính sách đổi trả & hoàn tiền',
      sections: [
        {
          icon: RefreshCw,
          iconColor: 'text-sky-400',
          heading: '1. Quy Định Hủy Lịch & Bảo Lưu Số Dư (ROLLOVER / CREDIT)',
          bullets: [
            ['Báo hủy/đổi lịch sớm (trước giờ chơi tối thiểu 12 giờ với Scrimmage/Coaching hoặc 24 giờ với Thuê sân):', <>Khách hàng được hỗ trợ chuyển đổi sang khung giờ còn trống khác hoặc <B cls="text-emerald-300">bảo lưu 100% số tiền đã đóng (ROLLOVER / CREDITED)</B> để cấn trừ trực tiếp cho buổi tiếp theo (thời hạn sử dụng bảo lưu trong 30 ngày).</>],
            ['Báo hủy sát giờ (dưới 12 giờ) hoặc vắng mặt không báo trước (No-show):', 'Rất tiếc CLB không thể hoàn tiền hay bảo lưu do suất sân / suất thi đấu đã được khóa riêng cho khách hàng.', true],
          ],
        },
        {
          icon: RotateCcw,
          iconColor: 'text-emerald-400',
          heading: '2. Cam Kết Hoàn Tiền 100% Khi Đầy Chỗ (Full Slot) Hoặc Lỗi CLB',
          bullets: [
            ['Trường hợp Full Slot / Newbie chưa phù hợp nhóm:', <>Nếu khách hàng đã chuyển khoản giữ chỗ nhưng ca Scrimmage/Training hoặc khung giờ sân đã kín chỗ trước đó (hoặc người mới chưa đạt mức cơ bản ở buổi đánh giá đầu tiên), DVA thực hiện <B cls="text-emerald-300">hoàn tiền 100%</B> số tiền khách đã chuyển (hoặc bảo lưu nếu khách đồng ý).</>],
            ['Sự kiện / buổi tập bị hủy bởi CLB:', 'Hoàn tiền 100% hoặc bảo lưu toàn bộ phí đã đóng theo lựa chọn của khách hàng.'],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-orange-400',
          heading: '3. Đổi Trả Sản Phẩm DVA Shop & Thời Gian Xử Lý Hoàn Tiền',
          bullets: [
            ['Đổi trả sản phẩm vật lý:', <>Hỗ trợ đổi size hoặc đổi sản phẩm mới trong vòng <B>07 ngày</B> kể từ ngày nhận hàng với điều kiện sản phẩm còn nguyên tem mác, chưa qua giặt/sử dụng. Áo đã in tên &amp; số cá nhân hóa không áp dụng đổi trả theo nhu cầu cá nhân (chỉ đổi mới hoặc hoàn 100% nếu DVA in sai nội dung hoặc sản phẩm lỗi).</>],
            ['Phương thức & thời gian hoàn tiền:', <>Tiền được hoàn trực tiếp qua chuyển khoản ngân hàng về đúng số tài khoản khách hàng cung cấp (qua biểu mẫu hoàn tiền trên website hoặc Zalo <span className="font-mono text-white">0768 299 329</span>) trong vòng <B>01 – 03 ngày làm việc</B> kể từ khi hai bên xác nhận yêu cầu hoàn tiền hợp lệ.</>],
          ],
        },
      ],
    },
    en: {
      badge: 'Refund & Cancellation Policy',
      shortTab: 'Refund Policy',
      title: 'Refund, Rollover & Cancellation Policy',
      subtitle: 'Transparent rules on rescheduling, credit rollover, 100% full-slot refunds, DVA Shop merchandise exchanges, and bank refund processing timelines.',
      documentTitle: 'Refund & Cancellation Policy',
      sections: [
        {
          icon: RefreshCw,
          iconColor: 'text-sky-400',
          heading: '1. Cancellation & Credit Rollover Rules',
          bullets: [
            ['Early Cancellation / Reschedule (at least 12h ahead for Scrimmage/Coaching or 24h ahead for Court Rental):', <>You may switch to another open slot or receive a <B cls="text-emerald-300">100% credit rollover (CREDITED)</B> applied directly to your next session within 30 days.</>],
            ['Late Cancellation (under 12 hours) or No-Show:', 'Because the court or roster spot was locked exclusively for you, late cancellations and no-shows are non-refundable and ineligible for rollover.', true],
          ],
        },
        {
          icon: RotateCcw,
          iconColor: 'text-emerald-400',
          heading: '2. 100% Refund Guarantee (Full Slot or Club Cancellation)',
          bullets: [
            ['Full Slot or Beginner Club-Entry Protection:', <>If your transfer arrives after a Scrimmage/Training session or court slot has already filled (or if a complete beginner cannot yet join an active squad after initial evaluation), DVA issues a <B cls="text-emerald-300">100% full refund</B> (or credit rollover at your choice).</>],
            ['Session or Event Cancelled by DVA:', 'You are entitled to either a 100% full refund or a 100% credit rollover based on your preference.'],
          ],
        },
        {
          icon: ShieldCheck,
          iconColor: 'text-orange-400',
          heading: '3. DVA Shop Exchanges & Refund Processing Time',
          bullets: [
            ['Merchandise Exchanges:', <>Size or item exchanges are supported within <B>07 days</B> of receipt provided items remain unworn, unwashed, and with original tags intact. Custom-printed jerseys (name &amp; number) cannot be returned for personal preference, except for a free replacement or 100% refund in case of manufacturing or printing defects by DVA.</>],
            ['Refund Method & Timeline:', <>Approved refunds are transferred directly back to your designated bank account (submitted via our online refund form or Zalo/WhatsApp <span className="font-mono text-white">0768 299 329</span>) within <B>01 – 03 business days</B>.</>],
          ],
        },
      ],
    },
  },
};

export const PolicySections: React.FC<{ policy: PolicyKey; lang: PolicyLang; compact?: boolean }> = ({
  policy,
  lang,
  compact = false,
}) => {
  const cardCls = compact
    ? 'rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5 space-y-3'
    : 'rounded-3xl bg-white/[0.04] backdrop-blur-md border border-white/[0.08] p-6 sm:p-7 space-y-4';

  return (
    <>
      {POLICY_CONTENT[policy][lang].sections.map((sec) => {
        const Icon = sec.icon;
        return (
          <section key={sec.heading} className={cardCls}>
            <div className="flex items-center gap-2.5">
              <Icon className={`w-5 h-5 ${sec.iconColor} shrink-0`} />
              <h2 className={`font-heading font-black text-white ${compact ? 'text-sm sm:text-base' : 'text-lg'}`}>
                {sec.heading}
              </h2>
            </div>
            {sec.paragraphs?.map((p, idx) => (
              <p key={idx} className="text-xs sm:text-sm text-slate-300 leading-relaxed">{p}</p>
            ))}
            {sec.bullets && (
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {sec.bullets.map(([lead, text, isAlert], idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    {isAlert ? (
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    <span>{lead && <strong className="text-white">{lead} </strong>}{text}</span>
                  </li>
                ))}
              </ul>
            )}
            {sec.columns && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs text-slate-300">
                {sec.columns.map(([title, items]) => (
                  <div key={title} className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-2">
                    <h3 className="font-bold text-white">{title}</h3>
                    <ul className="space-y-1.5 leading-relaxed">
                      {items.map((item, idx) => <li key={idx}>• {item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </>
  );
};
