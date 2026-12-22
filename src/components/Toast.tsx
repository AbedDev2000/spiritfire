import React, { useEffect, useState, useRef } from 'react';
import { ToastItem } from '../context/ToastContext';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';

interface ToastProps {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}

// Subtle synthesized audio feedback (no external sound files required)
const playNotificationSound = (type: ToastItem['type']) => {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    const now = ctx.currentTime;

    if (type === 'success') {
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12); // G5
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (type === 'error') {
      osc.frequency.setValueAtTime(329.63, now); // E4
      osc.frequency.exponentialRampToValueAtTime(261.63, now + 0.15); // C4
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (type === 'warning') {
      osc.frequency.setValueAtTime(440, now); // A4
      osc.frequency.exponentialRampToValueAtTime(415.3, now + 0.15); // G#4
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else {
      osc.frequency.setValueAtTime(587.33, now); // D5
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  } catch {
    // Gracefully ignore audio autoplay policies or failures
  }
};

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const [isPaused, setIsPaused] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [progress, setProgress] = useState(100);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const remainingTimeRef = useRef<number>(toast.duration || 4500);

  // Play sound on mount
  useEffect(() => {
    playNotificationSound(toast.type);
  }, [toast.type]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      onDismiss(toast.id);
    }, 220);
  };

  // Auto-dismiss countdown with pause-on-hover
  useEffect(() => {
    if (!toast.duration || toast.duration <= 0) return;

    if (isPaused) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    startTimeRef.current = Date.now();
    const intervalTime = 40;
    const totalDuration = toast.duration;

    const interval = setInterval(() => {
      if (isPaused) return;
      const elapsed = Date.now() - startTimeRef.current;
      const timeLeft = Math.max(0, remainingTimeRef.current - elapsed);
      const currentPercent = (timeLeft / totalDuration) * 100;
      setProgress(currentPercent);

      if (timeLeft <= 0) {
        clearInterval(interval);
        handleDismiss();
      }
    }, intervalTime);

    return () => {
      clearInterval(interval);
    };
  }, [isPaused, toast.duration]);

  const handleMouseEnter = () => {
    if (!toast.duration || toast.duration <= 0) return;
    const elapsed = Date.now() - startTimeRef.current;
    remainingTimeRef.current = Math.max(0, remainingTimeRef.current - elapsed);
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    if (!toast.duration || toast.duration <= 0) return;
    setIsPaused(false);
  };

  // Determine styles & icons based on toast type
  let config = {
    containerClass: 'bg-[#15231c]/95 border-emerald-500/50 shadow-emerald-950/40 text-emerald-100',
    iconWrapperClass: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    titleClass: 'text-emerald-200',
    messageClass: 'text-emerald-100/80',
    progressBarClass: 'bg-gradient-to-r from-emerald-500 to-[#fabd00]',
    categoryBadgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    defaultCategory: 'Confirmation',
    icon: <CheckCircle2 className="w-5 h-5 flex-shrink-0" />,
  };

  if (toast.type === 'error') {
    config = {
      containerClass: 'bg-[#271317]/95 border-rose-500/50 shadow-rose-950/40 text-rose-100',
      iconWrapperClass: 'bg-rose-500/20 text-rose-400 border border-rose-500/30',
      titleClass: 'text-rose-200',
      messageClass: 'text-rose-100/85',
      progressBarClass: 'bg-gradient-to-r from-rose-500 to-[#d32f2f]',
      categoryBadgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      defaultCategory: 'Erreur',
      icon: <AlertCircle className="w-5 h-5 flex-shrink-0" />,
    };
  } else if (toast.type === 'warning') {
    config = {
      containerClass: 'bg-[#261b11]/95 border-amber-500/50 shadow-amber-950/40 text-amber-100',
      iconWrapperClass: 'bg-amber-500/20 text-amber-400 border border-amber-500/30',
      titleClass: 'text-amber-200',
      messageClass: 'text-amber-100/85',
      progressBarClass: 'bg-gradient-to-r from-[#fd6c00] to-[#fabd00]',
      categoryBadgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      defaultCategory: 'Attention',
      icon: <AlertTriangle className="w-5 h-5 flex-shrink-0" />,
    };
  } else if (toast.type === 'info') {
    config = {
      containerClass: 'bg-[#1b1c1c]/95 border-[#fabd00]/40 shadow-black/60 text-[#f5efe6]',
      iconWrapperClass: 'bg-[#fabd00]/15 text-[#fabd00] border border-[#fabd00]/30',
      titleClass: 'text-[#fabd00]',
      messageClass: 'text-[#e4beba]',
      progressBarClass: 'bg-gradient-to-r from-[#fabd00] to-[#fd6c00]',
      categoryBadgeClass: 'bg-[#fabd00]/10 text-[#fabd00] border-[#fabd00]/30',
      defaultCategory: 'Information',
      icon: <Info className="w-5 h-5 flex-shrink-0" />,
    };
  }

  const category = toast.category || config.defaultCategory;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl border backdrop-blur-md shadow-2xl transition-all duration-200 ${
        config.containerClass
      } ${
        isExiting
          ? 'opacity-0 translate-y-3 scale-95'
          : 'opacity-100 translate-y-0 scale-100 animate-in fade-in slide-in-from-bottom-2'
      }`}
    >
      <div className="p-4 sm:p-4.5 flex items-start gap-3.5">
        {/* Semantic Icon with Glow */}
        <div className={`p-2 rounded-xl flex-shrink-0 shadow-inner ${config.iconWrapperClass}`}>
          {config.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pr-1">
          {/* Category Tag & Time */}
          <div className="flex items-center gap-2 mb-1">
            <span
              className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md border ${config.categoryBadgeClass}`}
            >
              {category}
            </span>
            <span className="text-[10px] text-white/40">À l'instant</span>
          </div>

          {/* Title */}
          <h4 className={`text-sm font-bold leading-snug font-headline ${config.titleClass}`}>
            {toast.title}
          </h4>

          {/* Message Description */}
          {toast.message && (
            <p className={`text-xs mt-1 leading-relaxed ${config.messageClass}`}>
              {toast.message}
            </p>
          )}

          {/* Optional Action Button */}
          {toast.action && (
            <div className="mt-2.5 pt-2 border-t border-white/10">
              <button
                onClick={() => {
                  toast.action?.onClick();
                  handleDismiss();
                }}
                className="text-xs font-bold px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                {toast.action.label}
              </button>
            </div>
          )}
        </div>

        {/* Dismiss Button */}
        <button
          onClick={handleDismiss}
          aria-label="Fermer la notification"
          className="text-white/40 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors -mr-1 -mt-1 flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress Bar for Auto-dismiss countdown */}
      {toast.duration && toast.duration > 0 && (
        <div className="w-full h-1 bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-75 ease-linear ${config.progressBarClass}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
};

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <aside
      aria-label="Notifications système"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[9999] flex flex-col gap-2.5 max-w-sm sm:max-w-md w-full pointer-events-none px-3 sm:px-0"
    >
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </aside>
  );
};
