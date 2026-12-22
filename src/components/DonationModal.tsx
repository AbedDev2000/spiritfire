import React, { useState } from 'react';
import { Heart, X } from 'lucide-react';
import { formatFCFA } from '../lib/format';

interface DonationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmDonation: (amount: number) => void;
}

const MIN_DONATION = 5000;
const MAX_DONATION = 1000000;
const PRESETS = [5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];

export const DonationModal: React.FC<DonationModalProps> = ({ isOpen, onClose, onConfirmDonation }) => {
  const [amount, setAmount] = useState(10000);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const isValid = Number.isFinite(amount) && amount >= MIN_DONATION && amount <= MAX_DONATION;

  const handleAmountChange = (raw: string) => {
    const num = Number(raw);
    setAmount(num);
    if (!Number.isFinite(num) || num < MIN_DONATION || num > MAX_DONATION) {
      setError(`Le montant doit être compris entre ${formatFCFA(MIN_DONATION)} et ${formatFCFA(MAX_DONATION)}.`);
    } else {
      setError(null);
    }
  };

  const handleConfirm = () => {
    if (!isValid) {
      setError(`Veuillez saisir un montant entre ${formatFCFA(MIN_DONATION)} et ${formatFCFA(MAX_DONATION)}.`);
      return;
    }
    onConfirmDonation(Math.round(amount));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="max-w-md w-full bg-white dark:bg-[#191614] border border-[#e6ddd2] dark:border-[#2c2521] rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#c62828] dark:text-[#f2be22]">
              Soutien au Ministère
            </p>
            <h2 className="font-headline text-2xl font-bold text-[#1f1916] dark:text-[#f7f2ec] mt-1">
              Faire un don
            </h2>
          </div>
          <button onClick={onClose} aria-label="Fermer" className="p-1.5 rounded-lg hover:bg-[#f2ebe1] dark:hover:bg-[#241f1c]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#5c4f47] dark:text-[#b8aaa0] leading-relaxed">
          Merci de contribuer aux productions musicales, veillées de louange et actions solidaires du Collectif Spirit-Fire.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setAmount(val);
                setError(null);
              }}
              className={`py-2 px-1.5 rounded-lg text-[11px] font-bold tabular-nums transition-colors ${
                amount === val
                  ? 'bg-[#c62828] text-white'
                  : 'bg-[#f3ede4] dark:bg-[#241f1c] text-[#1f1916] dark:text-[#f3ede6] hover:bg-[#e8dfd4] dark:hover:bg-[#302823]'
              }`}
            >
              {formatFCFA(val).replace(' FCFA', '')}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#5c4f47] dark:text-[#a8988d]">
            Montant en FCFA (5.000 à 1.000.000 FCFA)
          </label>
          <div className="relative">
            <input
              type="number"
              min={MIN_DONATION}
              max={MAX_DONATION}
              step={1000}
              value={Number.isFinite(amount) ? amount : ''}
              onChange={(e) => handleAmountChange(e.target.value)}
              className="w-full px-4 py-3 pr-16 rounded-lg bg-[#faf7f2] dark:bg-[#110f0e] border border-[#ddd3c6] dark:border-[#2c2521] text-sm font-bold tabular-nums text-[#1f1916] dark:text-[#f3ede6] focus:outline-none focus:border-[#c62828]"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6e5f56] dark:text-[#a8988d]">
              FCFA
            </span>
          </div>
          {error && <p className="text-xs font-semibold text-[#c62828] dark:text-[#ff7b76]">{error}</p>}
        </div>

        <button
          onClick={handleConfirm}
          disabled={!isValid}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#c62828] hover:bg-[#ad1f1f] text-white font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Heart className="w-4 h-4" />
          <span>Promettre un don de {formatFCFA(isValid ? amount : MIN_DONATION)}</span>
        </button>
      </div>
    </div>
  );
};
