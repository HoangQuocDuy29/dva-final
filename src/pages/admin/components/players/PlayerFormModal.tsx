import React from 'react';
import { X, Loader2, Upload, Check } from 'lucide-react';
import {
  Player,
  PlayerGender,
  PlayerLevel,
  SkillRank,
  VALID_SQUADS,
  VolleyballPosition,
  resolvePlayerSquads,
} from '../../../../types';
import { SKILL_RANK_LIST } from '../../../../shared/skillRanks';
import { optimizeCloudinaryUrl, uploadToCloudinary } from '../../../../utils/cloudinary';
import { CountrySelect } from '../../../../components/common/CountrySelect';

export interface PlayerFormModalProps {
  isOpen: boolean;
  editingPlayer: Player | null;
  playerForm: Partial<Player>;
  setPlayerForm: React.Dispatch<React.SetStateAction<Partial<Player>>>;
  isUploadingPlayerPhoto: boolean;
  setIsUploadingPlayerPhoto: React.Dispatch<React.SetStateAction<boolean>>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  notify: (message: string, durationMs?: number) => void;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({
  isOpen,
  editingPlayer,
  playerForm,
  setPlayerForm,
  isUploadingPlayerPhoto,
  setIsUploadingPlayerPhoto,
  onClose,
  onSubmit,
  notify,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="dva-glass-modal w-full max-w-full sm:max-w-lg md:max-w-2xl p-4 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.8)] text-white space-y-4 max-h-[90dvh] overflow-y-auto no-scrollbar">
        <div className="flex justify-between items-center border-b border-white/10 pb-3">
          <h3 className="font-heading font-black text-base">
            {editingPlayer ? `Edit Athlete: ${editingPlayer.fullName}` : 'Add New Athlete'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer transition-colors duration-150 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Họ và tên VĐV (Full Name) *</label>
            <input
              type="text"
              required
              placeholder="e.g. Nguyễn Văn An"
              value={playerForm.fullName}
              onChange={(e) => setPlayerForm({ ...playerForm, fullName: e.target.value })}
              className="dva-glass-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          {/* GENDER SELECTION: UNKNOWN / MALE / FEMALE */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1.5">Giới tính (Gender)</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { value: null, label: 'Chưa rõ', activeClass: 'bg-white/[0.12] border-white/35 text-white' },
                { value: 'MALE' as PlayerGender, label: '♂ Nam', activeClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200' },
                { value: 'FEMALE' as PlayerGender, label: '♀ Nữ', activeClass: 'bg-pink-500/20 border-pink-400/60 text-pink-200' },
              ] as const).map((opt) => {
                const isSelected = (playerForm.gender ?? null) === opt.value;
                return (
                  <button
                    key={opt.value ?? 'UNKNOWN'}
                    type="button"
                    onClick={() => setPlayerForm({ ...playerForm, gender: opt.value })}
                    aria-pressed={isSelected}
                    className={`py-2 px-3 rounded-full border text-xs font-bold transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? opt.activeClass
                        : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* MULTI-SQUAD SELECTION: SENIOR / JUNIOR / YOUTH (Min 1 required; first selected is primary) */}
          {(() => {
            const selectedSquads = resolvePlayerSquads(playerForm);
            const squadMeta: Record<PlayerLevel, { label: string; activeClass: string; dotClass: string }> = {
              SENIOR: {
                label: 'SENIOR',
                activeClass: 'bg-red-500/20 border-red-400/60 text-red-200',
                dotClass: 'bg-red-400',
              },
              JUNIOR: {
                label: 'JUNIOR',
                activeClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
                dotClass: 'bg-sky-400',
              },
              YOUTH: {
                label: 'YOUTH',
                activeClass: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
                dotClass: 'bg-emerald-400',
              },
            };
            const handleToggleSquad = (target: PlayerLevel) => {
              const exists = selectedSquads.includes(target);
              if (exists && selectedSquads.length <= 1) {
                notify('Mỗi VĐV bắt buộc thuộc tối thiểu 1 đội hình.', 2500);
                return;
              }
              const nextSquads = exists
                ? selectedSquads.filter((s) => s !== target)
                : [...selectedSquads, target];
              setPlayerForm({
                ...playerForm,
                squads: nextSquads,
                level: nextSquads[0],
              });
            };
            return (
              <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-rose-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-slate-200 font-bold">
                    Đội Hình Tham Gia (Multi-Squad) *
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Chọn 1 hoặc nhiều · Squad đầu là <strong className="text-orange-300">Chính</strong>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Squad selection">
                  {VALID_SQUADS.map((squad) => {
                    const isSelected = selectedSquads.includes(squad);
                    const isPrimary = selectedSquads[0] === squad;
                    const meta = squadMeta[squad];
                    return (
                      <button
                        key={squad}
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        onClick={() => handleToggleSquad(squad)}
                        className={`relative py-2 px-3 rounded-full border text-xs font-bold transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-orange-500/50 ${
                          isSelected
                            ? `${meta.activeClass} ${isPrimary ? 'ring-1 ring-orange-400/70 shadow-sm' : ''}`
                            : 'bg-white/[0.04] border-white/10 text-slate-400 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{meta.label}</span>
                        {isPrimary && (
                          <span
                            title="Squad chính (Primary)"
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400">
                  Đang chọn:{' '}
                  <strong className="text-slate-200">
                    {selectedSquads.map((s, i) => (i === 0 ? `${s} (Chính)` : s)).join(' · ')}
                  </strong>
                  . Mọi thay đổi số áo, ảnh, bật đà/chắn sẽ tự động đồng bộ trên tất cả các tab đội hình này.
                </p>
              </div>
            );
          })()}

          {/* USAV SKILL RANK SELECTION */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-sky-500/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-slate-200 font-bold">
                🇺🇸 Hạng Trình Độ USAV (Skill Rank)
              </label>
              <a
                href="/information/skill-levels"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] font-bold text-sky-300 hover:text-orange-400 transition-colors"
              >
                Xem bảng chuẩn USAV ↗
              </a>
            </div>
            <select
              value={playerForm.skillRank || ''}
              onChange={(e) => {
                const val = e.target.value;
                setPlayerForm({
                  ...playerForm,
                  skillRank: (val === '' ? null : val) as SkillRank | null,
                });
              }}
              className="dva-glass-input w-full px-3.5 py-2 text-xs font-semibold [color-scheme:dark]"
            >
              <option value="" className="bg-[#0E1118] text-slate-300">Chưa xếp hạng (Unranked)</option>
              {SKILL_RANK_LIST.map((tier) => (
                <option key={tier.code} value={tier.code} className="bg-[#0E1118] text-white">
                  {tier.code} — {tier.labelVi}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400">
              Hiển thị trực tiếp dưới dạng badge (VD: RANK: BB, RANK: A, RANK: OPEN) trên thẻ cầu thủ tại trang Players.
            </p>
          </div>

          {/* CAPTAIN TOGGLE (Required by user) */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-amber-500/35 flex items-center justify-between gap-3">
            <div>
              <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5 cursor-pointer">
                <span>⭐ Đội Trưởng (Team Captain)</span>
              </label>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Nếu bật (true), thẻ cầu thủ sẽ nổi bật dòng chữ "★ CAPTAIN" ở đầu card. Nếu tắt (false) sẽ không hiện.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={Boolean(playerForm.captain || playerForm.isCaptain)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPlayerForm({ ...playerForm, captain: checked, isCaptain: checked });
                }}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-white/15 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-white/30 after:border after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:bg-amber-500"></div>
            </label>
          </div>

          {/* PHOTO UPLOAD & CLOUD STORAGE */}
          <div className="bg-white/[0.03] p-3.5 rounded-2xl border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-200 font-bold block">
                Ảnh Chân Dung VĐV (Tải lên hoặc dán link Cloud)
              </label>
              {playerForm.avatarUrl && (
                <button
                  type="button"
                  onClick={() => setPlayerForm({ ...playerForm, avatarUrl: '' })}
                  className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                >
                  Xóa ảnh
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="w-16 h-20 rounded-xl bg-white/[0.04] border border-white/12 overflow-hidden flex items-center justify-center shrink-0">
                {playerForm.avatarUrl ? (
                  <img
                    src={optimizeCloudinaryUrl(playerForm.avatarUrl, 'thumb')}
                    alt="Preview"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-slate-500 font-bold text-center px-1">Chưa có ảnh</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <label className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors duration-150 ${
                  isUploadingPlayerPhoto 
                    ? 'bg-white/[0.04] text-slate-400 border-white/10 cursor-wait' 
                    : 'bg-white/[0.06] hover:bg-white/[0.12] text-white border-white/12 cursor-pointer'
                }`}>
                  {isUploadingPlayerPhoto ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
                      <span>Đang tải lên Cloud...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-orange-400" />
                      <span>Tải ảnh lên (Cloudinary / File)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingPlayerPhoto}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        setIsUploadingPlayerPhoto(true);
                        try {
                          const subFolder = `${playerForm.level || 'SENIOR'}/${playerForm.position || 'OH'}`;
                          const res = await uploadToCloudinary(file, 'players', subFolder);
                          setPlayerForm((prev) => ({ ...prev, avatarUrl: res.url }));
                          notify(`Đã tải ảnh VĐV lên thư mục Cloud: ${res.folder}`, 3500);
                        } catch (err) {
                          console.error('Upload error:', err);
                        } finally {
                          setIsUploadingPlayerPhoto(false);
                        }
                      }
                    }}
                  />
                </label>

                <input
                  type="url"
                  placeholder="Hoặc dán URL ảnh trực tiếp (Cloudinary / Unsplash / CDN)..."
                  value={playerForm.avatarUrl || ''}
                  onChange={(e) => setPlayerForm({ ...playerForm, avatarUrl: e.target.value })}
                  className="dva-glass-input w-full px-3 py-1.5 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-semibold mb-1">Số áo thi đấu (#)</label>
              <input
                type="number"
                min={1}
                max={99}
                required
                value={playerForm.jerseyNumber}
                onChange={(e) => setPlayerForm({ ...playerForm, jerseyNumber: Number(e.target.value) })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Vị trí (Position)</label>
              <select
                value={playerForm.position}
                onChange={(e) => setPlayerForm({ ...playerForm, position: e.target.value as VolleyballPosition })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-semibold [color-scheme:dark]"
              >
                <option value="OH" className="bg-[#0E1118] text-white">Chủ công (OH - Outside Hitter)</option>
                <option value="OP" className="bg-[#0E1118] text-white">Đối chuyền (OP - Opposite Hitter)</option>
                <option value="MB" className="bg-[#0E1118] text-white">Phụ công (MB - Middle Blocker)</option>
                <option value="S" className="bg-[#0E1118] text-white">Chuyền hai (S - Setter)</option>
                <option value="L" className="bg-[#0E1118] text-white">Libero (L - Defense Specialist)</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Chiều cao (cm)</label>
              <input
                type="number"
                required
                value={playerForm.height}
                onChange={(e) => setPlayerForm({ ...playerForm, height: Number(e.target.value) })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Tầm bật đập (cm)</label>
              <input
                type="number"
                required
                value={playerForm.spikeTouch}
                onChange={(e) => setPlayerForm({ ...playerForm, spikeTouch: Number(e.target.value) })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums !text-orange-400 font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Tầm bật chắn (cm)</label>
              <input
                type="number"
                placeholder="270"
                value={playerForm.blockTouch ?? ''}
                onChange={(e) => setPlayerForm({ ...playerForm, blockTouch: Number(e.target.value) })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums !text-orange-400 font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Năm sinh (Born Year)</label>
              <input
                type="number"
                min={1950}
                max={2030}
                placeholder="VD: 2003"
                value={playerForm.bornYear ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  setPlayerForm({
                    ...playerForm,
                    bornYear: raw === '' ? undefined : Number(raw),
                  });
                }}
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Năm gia nhập CLB (Joined) *</label>
              <input
                type="number"
                min={2010}
                max={2035}
                required
                value={playerForm.joined ?? playerForm.joinedYear ?? 2025}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPlayerForm({ ...playerForm, joined: val, joinedYear: val });
                }}
                placeholder="e.g. 2025"
                className="dva-glass-input w-full px-3.5 py-2 text-xs font-mono tabular-nums !text-emerald-400 font-bold"
              />
            </div>

            <div>
              <CountrySelect
                label="Quốc gia / Quốc tịch (Country & Flag) *"
                value={(playerForm.countryCode || 'VN').toUpperCase()}
                onChange={(country) => {
                  setPlayerForm({
                    ...playerForm,
                    country: country.name,
                    countryName: country.name,
                    countryCode: country.code,
                    countryFlag: country.flag,
                  });
                }}
              />
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1">Quê quán / Tỉnh thành (Hometown)</label>
              <input
                type="text"
                value={playerForm.hometownCountry || ''}
                onChange={(e) => setPlayerForm({ ...playerForm, hometownCountry: e.target.value })}
                className="dva-glass-input w-full px-3.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Giới thiệu ngắn / Điểm mạnh phong trào</label>
            <textarea
              rows={2}
              value={playerForm.bio || ''}
              onChange={(e) => setPlayerForm({ ...playerForm, bio: e.target.value })}
              placeholder="e.g. Cựu tuyển thủ trường đại học, đập biên uy lực, phát bóng tấn công..."
              className="dva-glass-input w-full px-3.5 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-slate-300 hover:text-white font-bold cursor-pointer transition-colors duration-150"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="h-9 px-5 bg-gradient-to-r from-[#B91C1C] via-[#EA580C] to-[#F97316] rounded-full text-white font-bold cursor-pointer hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_rgba(249,115,22,0.3)] transition-colors duration-150"
            >
              Lưu VĐV Vào Danh Sách
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
