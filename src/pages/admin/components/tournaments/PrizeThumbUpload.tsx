import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import { optimizeCloudinaryUrl, uploadToCloudinary } from '../../../../utils/cloudinary';

export interface PrizeThumbUploadProps {
  imageUrl?: string;
  alt: string;
  title: string;
  subFolder: string;
  size?: 'sm' | 'md';
  tone?: 'orange' | 'sky' | 'amber';
  onUploaded: (secureUrl: string) => void;
  onUploadingChange: (delta: number) => void;
  notify: (msg: string, durationMs?: number) => void;
  successMessage?: string;
}

const TONE_CLS = {
  orange: {
    btn: 'bg-white/[0.05] border-white/15 hover:border-orange-400/60',
    spin: 'text-orange-400',
    icon: 'text-slate-400 group-hover:text-orange-300',
  },
  sky: {
    btn: 'bg-white/[0.05] border-white/15 hover:border-sky-400/60',
    spin: 'text-sky-400',
    icon: 'text-slate-400 group-hover:text-sky-300',
  },
  amber: {
    btn: 'bg-white/[0.06] border-amber-400/40 hover:border-amber-300',
    spin: 'text-amber-300',
    icon: 'text-amber-300/80 group-hover:text-amber-200',
  },
} as const;

export const PrizeThumbUpload: React.FC<PrizeThumbUploadProps> = ({
  imageUrl,
  alt,
  title,
  subFolder,
  size = 'sm',
  tone = 'orange',
  onUploaded,
  onUploadingChange,
  notify,
  successMessage = 'Đã tải ảnh hiện vật lên Cloudinary.',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const t = TONE_CLS[tone];
  const sizeCls = size === 'md' ? 'w-12 h-12 rounded-xl' : 'w-10 h-10 rounded-lg';

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    onUploadingChange(1);
    try {
      const res = await uploadToCloudinary(file, 'tournaments', subFolder);
      onUploaded(res.secure_url);
      notify(successMessage);
    } catch (err: any) {
      notify(err?.message || 'Không thể tải ảnh lên Cloudinary.');
    } finally {
      setUploading(false);
      onUploadingChange(-1);
    }
  };

  return (
    <>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        title={title}
        className={`group relative shrink-0 overflow-hidden border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60 ${sizeCls} ${t.btn}`}
      >
        {uploading ? (
          <Loader2 className={`w-4 h-4 animate-spin ${t.spin}`} />
        ) : imageUrl ? (
          <>
            <img
              src={optimizeCloudinaryUrl(imageUrl, 'thumb')}
              alt={alt}
              loading="lazy"
              className="w-full h-full object-cover"
            />
            <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Upload className="w-3.5 h-3.5 text-white" />
            </span>
          </>
        ) : (
          <ImagePlus className={`${size === 'md' ? 'w-5 h-5' : 'w-4 h-4'} transition-colors ${t.icon}`} />
        )}
      </button>
    </>
  );
};
