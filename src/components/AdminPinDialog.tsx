import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { KeyRound, AlertCircle } from 'lucide-react';
import { EASE_OUT_EXPO } from '../utils/springs';

interface AdminPinDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  theme: 'light' | 'dark';
}

const CORRECT_PIN = '2024';

export const AdminPinDialog: React.FC<AdminPinDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  theme,
}) => {
  const isDark = theme === 'dark';
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [shake, setShake] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const resetPinTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (resetPinTimerRef.current !== null) {
      window.clearTimeout(resetPinTimerRef.current);
      resetPinTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    clearTimers();

    if (isOpen) {
      setPin('');
      setError(false);
      setShake(false);
      if (!dialog.open) {
        dialog.showModal();
      }
      inputRef.current?.focus({ preventScroll: true });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const triggerInvalidPinFeedback = () => {
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    if (resetPinTimerRef.current !== null) window.clearTimeout(resetPinTimerRef.current);
    setError(true);
    setShake(true);
    shakeTimerRef.current = window.setTimeout(() => {
      shakeTimerRef.current = null;
      setShake(false);
    }, 500);
    resetPinTimerRef.current = window.setTimeout(() => {
      resetPinTimerRef.current = null;
      setPin('');
    }, 600);
  };

  const handleInputChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 4);
    setPin(clean);
    if (error) setError(false);

    if (clean.length === 4) {
      if (clean === CORRECT_PIN) {
        onSuccess();
        onClose();
      } else {
        triggerInvalidPinFeedback();
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === CORRECT_PIN) {
      onSuccess();
      onClose();
    } else {
      triggerInvalidPinFeedback();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="pin-dialog-title"
      className={`native-modal-dialog w-[calc(100%-2rem)] max-w-sm m-auto p-0 rounded-3xl shadow-2xl border select-none overflow-hidden ${
        shake ? 'animate-shake' : ''
      } ${
        isDark
          ? 'bg-[#1E1D1C] border-transparent text-stone-100 shadow-black/80'
          : 'bg-white border-stone-200 text-stone-900 shadow-stone-300/50'
      }`}
    >
      <div className="w-full p-5 sm:p-6 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <motion.div
              key={isOpen ? 'pin-icon-open' : 'pin-icon-closed'}
              initial={{ rotate: -22, scale: 0.8 }}
              animate={{ rotate: shake ? [-10, 12, -8, 6, 0] : 0, scale: 1 }}
              transition={{
                rotate: shake
                  ? { duration: 0.38, ease: EASE_OUT_EXPO }
                  : { type: 'spring', stiffness: 420, damping: 18, mass: 0.7 },
                scale: { type: 'spring', stiffness: 420, damping: 18, mass: 0.7 },
              }}
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                isDark ? 'bg-[#262523] text-stone-200' : 'bg-stone-100 text-stone-800'
              }`}
            >
              <KeyRound className="w-4 h-4" />
            </motion.div>
            <div>
              <h2 id="pin-dialog-title" className="text-sm font-semibold tracking-normal leading-tight">
                Admin Verification
              </h2>
              <p className={`text-[11px] ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
                Enter 4-digit PIN for access
              </p>
            </div>
          </div>
        </div>

        {/* PIN Form */}
        <form onSubmit={handleSubmit} className="flex flex-col items-center gap-3 mt-1">
          {/* Visual 4-Digit Display (auto-verifies on 4th digit) */}
          <div
            onClick={() => inputRef.current?.focus({ preventScroll: true })}
            className="flex items-center justify-center gap-3 py-2 cursor-text"
          >
            {[0, 1, 2, 3].map((idx) => {
              const char = pin[idx];
              const isFilled = Boolean(char);
              const isNextCursor = idx === pin.length && !error;
              return (
                <motion.div
                  key={idx}
                  animate={{
                    scale: isFilled ? [1, 1.08, 1] : isNextCursor ? 1.03 : 1,
                  }}
                  transition={
                    isFilled
                      ? { duration: 0.24, ease: EASE_OUT_EXPO }
                      : { type: 'spring', stiffness: 520, damping: 20, mass: 0.65 }
                  }
                  className={`w-11 h-12 rounded-xl flex items-center justify-center text-lg font-semibold tabular-nums border transition-colors ${
                    isFilled
                      ? isDark
                        ? 'border-stone-400 bg-[#262523] text-stone-100'
                        : 'border-stone-900 bg-stone-100 text-stone-900'
                      : isNextCursor
                      ? isDark
                        ? 'border-stone-600 bg-[#262523]'
                        : 'border-stone-400 bg-white'
                      : isDark
                      ? 'border-transparent bg-[#262523]'
                      : 'border-stone-200 bg-white'
                  } ${
                    error
                      ? isDark
                        ? 'border-stone-300 text-stone-100'
                        : 'border-stone-900 text-stone-900'
                      : ''
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {isFilled && (
                      <motion.span
                        key={`pin-dot-${idx}`}
                        initial={{ scale: 0.2, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.3, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 560, damping: 18, mass: 0.6 }}
                        className="inline-block leading-none"
                      >
                        •
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>

          {/* Hidden Real Input for clean keyboard typing on desktop & mobile */}
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={pin}
            onChange={(e) => handleInputChange(e.target.value)}
            className="sr-only"
            autoComplete="off"
          />

          {error && (
            <div
              className={`flex items-center gap-1.5 text-xs font-medium animate-fadeIn ${
                isDark ? 'text-stone-300' : 'text-stone-700'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Incorrect PIN. Please try again.</span>
            </div>
          )}
        </form>
      </div>
    </dialog>
  );
};
