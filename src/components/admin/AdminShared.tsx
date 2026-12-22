import React, { useRef, useState } from 'react';
import { AlertTriangle, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../lib/api';

export const inputCls =
  'w-full px-3.5 py-2.5 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]';

export const labelCls =
  'block text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#a8988d] mb-1.5';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  description,
  loading,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="max-w-md w-full bg-white dark:bg-[#191614] border border-[#e6ddd2] dark:border-[#2c2521] rounded-2xl p-6 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-[#c62828]/12 text-[#c62828] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-headline text-lg font-bold text-[#1f1916] dark:text-[#f7f2ec]">
              {title}
            </h3>
            <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0]">{description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-lg border border-[#ddd3c6] dark:border-[#302823] text-sm font-semibold text-[#3f342e] dark:text-[#d7ccc3]"
          >
            Annuler
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white text-sm font-bold disabled:opacity-60"
          >
            <Trash2 className="w-4 h-4" />
            <span>{loading ? 'Suppression...' : 'Supprimer définitivement'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export const ImageUploadField: React.FC<ImageUploadFieldProps> = ({
  label,
  value,
  onChange,
  onError,
  onSuccess,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await api.uploadMedia(file);
      onChange(uploaded.url);
      onSuccess(`Image importée (${uploaded.sizeLabel})`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Échec de l’importation.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="URL https://... ou importer une image"
          className={inputCls}
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#1f1916] dark:bg-[#2a2420] text-white text-xs font-bold whitespace-nowrap shrink-0 hover:opacity-90 disabled:opacity-60"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Import...' : 'Depuis mon PC'}</span>
        </button>
        {value && !value.startsWith('asset:') && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Effacer"
            className="px-2.5 rounded-lg border border-[#ddd3c6] dark:border-[#2c2521] text-[#6e5f56]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
