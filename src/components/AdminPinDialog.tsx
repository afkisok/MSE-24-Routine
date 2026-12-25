import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { KeyRound, AlertCircle } from 'lucide-react';
import { CARD_INTERACTION_SPRING, EASE_OUT_EXPO, TACTILE_SPRING } from '../utils/springs';
import { verifyAdminPin } from '../utils/adminPin';

interface AdminPinDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (verifiedPin: string) => void;
  theme: 'light' | 'dark';
}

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
  const [isVerifying, setIsVerifying] = useState(false);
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
      setIsVerifying(false);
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

  const checkPinAgainstEdge = async (candidatePin: string) => {
    if (isVerifying) return;
    setIsVerifying(true);
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', pin: candidatePin }),
      });

      if (res.ok) {
        onSuccess(candidatePin);
        onClose();
        return;
      }

      if (res.status === 401) {
        triggerInvalidPinFeedback();
        return;
      }

      // Fallback for local Vite preview when /api/config isn't mounted
      if (verifyAdminPin(candidatePin)) {
        onSuccess(candidatePin);
        onClose();
      } else {
        triggerInvalidPinFeedback();
      }
    } catch {
      // Offline / local dev fallback
      if (verifyAdminPin(candidatePin)) {
        onSuccess(candidatePin);
        onClose();
      } else {
        triggerInvalidPinFeedback();
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleInputChange = (val: string) => {
    if (isVerifying) return;
    const clean = val.replace(/\D/g, '').slice(0, 4);
    setPin(clean);
    if (error) setError(false);

    if (clean.length === 4) {
      void checkPinAgainstEdge(clean);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length === 4) {
      void checkPinAgainstEdge(pin);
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
      className={`native-modal-dialog w-[calc(100%-2rem)] max-w-sm m-auto p-0 rounded-3xl select-none overflow-hidden ${
        shake ? 'animate-shake' : ''
      } ${
        isDark
          ? 'bg-[#282624] dark-top-matte-surface border-0 text-stone-100 shadow-[0_6px_18px_rgba(0,0,0,0.36),0_20px_48px_-10px_rgba(0,0,0,0.62),0_36px_80px_-16px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,250,245,0.055)]'
          : 'bg-[var(--lt-surface)] border-0 text-stone-900 [box-shadow:var(--lt-shadow-modal-sm)]'
      }`}
    >
      <div className="w-full p-5 sm:p-6 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <motion.div
              key={isOpen ? 'pin-icon-open' : 'pin-icon-closed'}
              initial={{ rotate: -22, scale: 0.8 }}
              animate={{ rotate: shake ? [-10, 12, -8, 6, 0] : 0, scale: 1 }}
              transition={{
                rotate: shake
                  ? { duration: 0.46, ease: EASE_OUT_EXPO }
                  : CARD_INTERACTION_SPRING,
                scale: CARD_INTERACTION_SPRING,
              }}
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                isDark ? 'bg-[#302E2B] text-stone-200' : 'bg-[var(--lt-canvas)] text-stone-800'
              }`}
            >
              <KeyRound className="w-4 h-4" />
            </motion.div>
            <div>
              <h2 id="pin-dialog-title" className="text-sm font-semibold tracking-normal leading-tight">
                Admin Verification
              </h2>
              <p className={`text-[12px] ${isDark ? 'text-stone-400' : 'text-stone-500'}`}>
                {isVerifying ? 'Verifying PIN...' : 'Enter 4-digit PIN for access'}
              </p>
            </div>
          </div>
        </div>

        {/* PIN Form */}
        <form onSubmit={handleSubmit} className="flex flex-col items-center gap-4 mt-2">
          {/* Visual 4-Digit Display (auto-verifies on 4th digit) */}
          <div
            onClick={() => inputRef.current?.focus({ preventScroll: true })}
            className="flex items-center justify-center gap-4 py-2 cursor-text"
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
                      ? { duration: 0.28, ease: EASE_OUT_EXPO }
                      : TACTILE_SPRING
                  }
                  className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-semibold tabular-nums border transition-colors ${
                    error
                      ? isDark
                        ? 'border-[var(--dk-accent)] bg-[#302E2B] text-[var(--dk-accent)]'
                        : 'border-[var(--lt-accent)] bg-[var(--lt-accent-5)] text-[var(--lt-accent)]'
                      : isFilled
                      ? isDark
                        ? 'border-stone-400 bg-[#302E2B] text-stone-100'
                        : 'border-stone-900 bg-[var(--lt-canvas)] text-stone-900'
                      : isNextCursor
                      ? isDark
                        ? 'border-stone-500 bg-[#302E2B]'
                        : 'border-stone-400 bg-[var(--lt-surface)]'
                      : isDark
                      ? 'border-transparent bg-[#302E2B]'
                      : 'border-transparent bg-[var(--lt-surface)]'
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {isFilled && (
                      <motion.span
                        key={`pin-dot-${idx}`}
                        initial={{ scale: 0.2, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.3, opacity: 0 }}
                        transition={TACTILE_SPRING}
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
              className={`flex items-center gap-2 text-xs font-medium animate-fadeIn ${
                isDark ? 'text-[var(--dk-accent)]' : 'text-[var(--lt-accent)]'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Incorrect PIN. Please try again.</span>
            </div>
          )}
        </form>
      </div>
    </dialog>
  );
};