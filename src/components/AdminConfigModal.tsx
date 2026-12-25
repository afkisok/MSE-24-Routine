import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'motion/react';
import { RotateCcw, RefreshCcw, Check, Eye, EyeOff, KeyRound, ArrowUpRight } from 'lucide-react';
import { DEFAULT_ROUTINE_CSV_URL, RoutineEvent, TermFinalExam } from '../types/routine';
import { BottomSheetModal } from './BottomSheetModal';
import { SmoothRefreshIcon } from './SmoothRefreshIcon';
import { TACTILE_SPRING, VIEW_TRANSITION } from '../utils/springs';
import {
  buildTomorrowEarliestReminder,
  buildWhatsAppSendUrl,
  copyTextToClipboard,
} from '../utils/reminderFormatter';

interface AdminConfigModalProps {
  onClose: () => void;
  currentUrl: string;
  currentCrWhatsApp: string;
  currentAcrWhatsApp: string;
  currentCrName: string;
  currentAcrName: string;
  onSaveGlobalConfig: (payload: {
    csvUrl: string;
    crWhatsApp: string;
    acrWhatsApp: string;
    crName: string;
    acrName: string;
  }) => Promise<boolean>;
  onChangeGlobalPin: (newPin: string) => Promise<{ ok: boolean; error?: string }>;
  onResetToOfficialDefault: () => Promise<boolean>;
  syncStatus: {
    status: 'idle' | 'syncing' | 'success' | 'error';
    message: string;
  };
  theme: 'light' | 'dark';
  events?: RoutineEvent[];
  termFinals?: TermFinalExam[];
  isTermFinalMode?: boolean;
  nowMs?: number;
}

export const AdminConfigModal: React.FC<AdminConfigModalProps> = ({
  onClose,
  currentUrl,
  currentCrWhatsApp,
  currentAcrWhatsApp,
  currentCrName,
  currentAcrName,
  onSaveGlobalConfig,
  onChangeGlobalPin,
  onResetToOfficialDefault,
  syncStatus,
  theme,
  events = [],
  termFinals = [],
  isTermFinalMode = false,
  nowMs,
}) => {
  const isDark = theme === 'dark';
  const [urlInput, setUrlInput] = useState(currentUrl);
  const [crWhatsAppInput, setCrWhatsAppInput] = useState(currentCrWhatsApp);
  const [acrWhatsAppInput, setAcrWhatsAppInput] = useState(currentAcrWhatsApp);
  const [crNameInput, setCrNameInput] = useState(currentCrName);
  const [acrNameInput, setAcrNameInput] = useState(currentAcrName);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [configError, setConfigError] = useState('');
  const [newPin, setNewPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isSavingPin, setIsSavingPin] = useState(false);
  const [pinSavedSuccess, setPinSavedSuccess] = useState(false);
  const [pinError, setPinError] = useState('');
  const [isReloading, setIsReloading] = useState(false);
  const [reminderCopied, setReminderCopied] = useState(false);
  const savedTimerRef = useRef<number | null>(null);
  const pinSavedTimerRef = useRef<number | null>(null);
  const reminderTimerRef = useRef<number | null>(null);

  const tomorrowReminder = useMemo(
    () =>
      buildTomorrowEarliestReminder({
        events,
        termFinals,
        isTermFinalMode,
        nowMs,
      }),
    [events, termFinals, isTermFinalMode, nowMs]
  );

  const whatsappSendUrl = useMemo(
    () => buildWhatsAppSendUrl(tomorrowReminder.message),
    [tomorrowReminder.message]
  );

  useEffect(() => {
    setUrlInput(currentUrl);
  }, [currentUrl]);

  useEffect(() => {
    setCrWhatsAppInput(currentCrWhatsApp);
  }, [currentCrWhatsApp]);

  useEffect(() => {
    setAcrWhatsAppInput(currentAcrWhatsApp);
  }, [currentAcrWhatsApp]);

  useEffect(() => {
    setCrNameInput(currentCrName);
  }, [currentCrName]);

  useEffect(() => {
    setAcrNameInput(currentAcrName);
  }, [currentAcrName]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
      if (pinSavedTimerRef.current !== null) window.clearTimeout(pinSavedTimerRef.current);
      if (reminderTimerRef.current !== null) window.clearTimeout(reminderTimerRef.current);
    };
  }, []);

  const handleSendReminderClick = () => {
    void copyTextToClipboard(tomorrowReminder.message);
    setReminderCopied(true);
    if (reminderTimerRef.current !== null) window.clearTimeout(reminderTimerRef.current);
    reminderTimerRef.current = window.setTimeout(() => setReminderCopied(false), 2500);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingConfig) return;
    setConfigError('');
    setIsSavingConfig(true);
    const ok = await onSaveGlobalConfig({
      csvUrl: urlInput.trim(),
      crWhatsApp: crWhatsAppInput.trim(),
      acrWhatsApp: acrWhatsAppInput.trim(),
      crName: crNameInput.trim(),
      acrName: acrNameInput.trim(),
    });
    setIsSavingConfig(false);

    if (!ok) {
      setConfigError('Failed to publish changes globally. Check your connection or PIN.');
      return;
    }

    setSavedSuccess(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleResetToDefault = async () => {
    if (isSavingConfig) return;
    setConfigError('');
    setIsSavingConfig(true);
    setUrlInput(DEFAULT_ROUTINE_CSV_URL);
    const ok = await onResetToOfficialDefault();
    setIsSavingConfig(false);

    if (!ok) {
      setConfigError('Failed to restore default CSV URL globally.');
      return;
    }

    setSavedSuccess(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handlePinChange = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 4);
    setNewPin(clean);
    if (pinError) setPinError('');
    if (pinSavedSuccess) setPinSavedSuccess(false);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPin) return;
    if (newPin.length !== 4) {
      setPinError('Enter a 4-digit numeric PIN.');
      return;
    }
    setIsSavingPin(true);
    const result = await onChangeGlobalPin(newPin);
    setIsSavingPin(false);

    if (!result.ok) {
      setPinError(result.error || 'Could not update global PIN.');
      return;
    }

    setPinError('');
    setNewPin('');
    setShowPin(false);
    setPinSavedSuccess(true);
    if (pinSavedTimerRef.current !== null) window.clearTimeout(pinSavedTimerRef.current);
    pinSavedTimerRef.current = window.setTimeout(() => setPinSavedSuccess(false), 2200);
  };

  const handleForceReload = async () => {
    if (isReloading) return;
    setIsReloading(true);

    try {
      const cleanupTasks: Promise<unknown>[] = [];
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        cleanupTasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.allSettled(regs.map((reg) => reg.unregister())))
        );
      }
      if (typeof window !== 'undefined' && 'caches' in window) {
        cleanupTasks.push(
          window.caches
            .keys()
            .then((keys) => Promise.allSettled(keys.map((key) => window.caches.delete(key))))
        );
      }
      await Promise.allSettled(cleanupTasks);
    } catch {
      // Proceed to cache-busted reload regardless
    }

    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('_r', String(Date.now()));
      window.location.replace(nextUrl.toString());
    } catch {
      window.location.reload();
    }
  };

  const statusText =
    syncStatus.status === 'success'
      ? 'Synced'
      : syncStatus.status === 'syncing'
      ? 'Syncing...'
      : syncStatus.status === 'error'
      ? 'Sync failed'
      : 'Ready';

  const secondaryBtnClass = `h-10 px-4 rounded-full text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer select-none border whitespace-nowrap transition-colors duration-200 disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 ${
    isDark
      ? 'bg-[#302E2B] border-transparent text-stone-200 hover:bg-[#383532] hover:text-stone-100 focus-visible:ring-stone-500'
      : 'bg-[var(--lt-canvas)] border-transparent text-stone-700 hover:bg-[var(--lt-tray)] hover:text-stone-900 focus-visible:ring-stone-900'
  }`;

  return (
    <BottomSheetModal
      onClose={onClose}
      theme={theme}
      ariaLabelledBy="admin-modal-title"
      sheetClassName="p-5 sm:p-6 overflow-hidden"
      renderHeader={(grabHandle) => (
        <>
          {grabHandle}

          {/* Flat Uppercase Eyebrow Strip */}
          <div
            className={`pb-4 mb-4 border-b flex items-center justify-between gap-4 transition-colors ${
              isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'
            }`}
          >
            <span
              className={`text-[12px] font-semibold uppercase tracking-wider shrink-0 ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              Admin
            </span>

            <span
              className={`text-[12px] font-medium font-sans ${
                syncStatus.status === 'error'
                  ? isDark
                    ? 'text-[var(--dk-accent)]'
                    : 'text-[var(--lt-accent)]'
                  : isDark
                  ? 'text-stone-200'
                  : 'text-stone-700'
              }`}
            >
              {statusText}
            </span>
          </div>
        </>
      )}
    >
      {/* Modal Heading */}
      <motion.h2
        id="admin-modal-title"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...VIEW_TRANSITION, delay: 0.04 }}
        className={`shrink-0 text-lg sm:text-xl font-bold tracking-tight leading-snug mb-4 ${
          isDark ? 'text-stone-100' : 'text-stone-900'
        }`}
      >
        Routine Configuration
      </motion.h2>

      {/* Borderless Vertical Sections with 1px Hairline Dividers */}
      <div
        data-modal-scrollable="true"
        className={`overflow-y-auto no-scrollbar overscroll-y-contain flex-1 min-h-0 flex flex-col divide-y pb-4 ${
          isDark ? 'divide-white/[0.075]' : 'divide-black/[0.06]'
        }`}
        onPointerDown={(e) => {
          if (e.currentTarget.scrollTop > 0) {
            e.stopPropagation();
          }
        }}
      >
        {/* Google Sheets CSV Source */}
        <motion.form
          onSubmit={handleSave}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...VIEW_TRANSITION, delay: 0.08 }}
          className="py-3 first:pt-0"
        >
          <label
            htmlFor="admin-csv-url-input"
            className={`block text-[12px] font-semibold uppercase tracking-wider ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            Google Sheets CSV
          </label>

          <div className="mt-2 flex items-center gap-2">
            <input
              id="admin-csv-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv"
              className={`flex-1 min-w-0 h-10 px-4 text-xs font-sans rounded-full border overflow-x-auto whitespace-nowrap transition-colors focus:outline-none focus:ring-2 ${
                isDark
                  ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                  : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
              }`}
            />

            <motion.button
              type="button"
              onClick={handleResetToDefault}
              disabled={isSavingConfig}
              onPointerDown={(e) => e.stopPropagation()}
              title="Restore Default CSV URL"
              aria-label="Restore Default CSV URL"
              whileHover={{ y: -1, scale: 1.04 }}
              whileTap={{ scale: 0.94 }}
              transition={TACTILE_SPRING}
              className={`w-10 h-10 rounded-full shrink-0 inline-flex items-center justify-center cursor-pointer select-none border transition-colors duration-200 disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 ${
                isDark
                  ? 'bg-[#302E2B] border-transparent text-stone-200 hover:bg-[#383532] hover:text-stone-100 focus-visible:ring-stone-500'
                  : 'bg-[var(--lt-canvas)] border-transparent text-stone-700 hover:bg-[var(--lt-tray)] hover:text-stone-900 focus-visible:ring-stone-900'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </motion.button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col justify-between">
              <label
                htmlFor="admin-cr-name-input"
                className={`block text-[12px] font-semibold uppercase tracking-wider leading-tight ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                CR Name
              </label>
              <input
                id="admin-cr-name-input"
                type="text"
                value={crNameInput}
                onChange={(e) => setCrNameInput(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                placeholder="e.g. Message CR"
                autoComplete="off"
                className={`mt-2 w-full h-10 px-4 text-xs font-sans rounded-full border transition-colors focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                    : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
                }`}
              />
            </div>

            <div className="flex flex-col justify-between">
              <label
                htmlFor="admin-cr-whatsapp-input"
                className={`block text-[12px] font-semibold uppercase tracking-wider leading-tight ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                CR WhatsApp
              </label>
              <input
                id="admin-cr-whatsapp-input"
                type="text"
                value={crWhatsAppInput}
                onChange={(e) => setCrWhatsAppInput(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                placeholder="8801XXXXXXXXX or @username"
                autoComplete="off"
                className={`mt-2 w-full h-10 px-4 text-xs font-sans rounded-full border transition-colors focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                    : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
                }`}
              />
            </div>

            <div className="flex flex-col justify-between">
              <label
                htmlFor="admin-acr-name-input"
                className={`block text-[12px] font-semibold uppercase tracking-wider leading-tight ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                ACR Name
              </label>
              <input
                id="admin-acr-name-input"
                type="text"
                value={acrNameInput}
                onChange={(e) => setAcrNameInput(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                placeholder="e.g. Message ACR"
                autoComplete="off"
                className={`mt-2 w-full h-10 px-4 text-xs font-sans rounded-full border transition-colors focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                    : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
                }`}
              />
            </div>

            <div className="flex flex-col justify-between">
              <label
                htmlFor="admin-acr-whatsapp-input"
                className={`block text-[12px] font-semibold uppercase tracking-wider leading-tight ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                ACR WhatsApp
              </label>
              <input
                id="admin-acr-whatsapp-input"
                type="text"
                value={acrWhatsAppInput}
                onChange={(e) => setAcrWhatsAppInput(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                placeholder="8801XXXXXXXXX or @username"
                autoComplete="off"
                className={`mt-2 w-full h-10 px-4 text-xs font-sans rounded-full border transition-colors focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                    : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
                }`}
              />
            </div>
          </div>

          {configError && (
            <p
              className={`mt-3 text-[12px] font-medium ${
                isDark ? 'text-[var(--dk-accent)]' : 'text-[var(--lt-accent)]'
              }`}
            >
              {configError}
            </p>
          )}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <motion.button
              type="submit"
              disabled={syncStatus.status === 'syncing' || isSavingConfig}
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              transition={TACTILE_SPRING}
              className={`w-full h-10 px-4 rounded-full font-semibold text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer select-none transition-colors duration-200 disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 ${
                isDark
                  ? 'bg-stone-100 text-stone-900 hover:bg-stone-200 focus-visible:ring-stone-400'
                  : 'bg-stone-900 text-white hover:bg-stone-800 focus-visible:ring-stone-900'
              }`}
            >
              {savedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <SmoothRefreshIcon
                    isSyncing={syncStatus.status === 'syncing' || isSavingConfig}
                    syncStatus={syncStatus.status}
                    className="w-3.5 h-3.5 block"
                  />
                  <span>{isSavingConfig ? 'Saving...' : 'Save & Re-sync'}</span>
                </>
              )}
            </motion.button>

            <motion.button
              type="button"
              onClick={handleForceReload}
              disabled={isReloading}
              title="Clear cached assets and force a fresh browser page reload"
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              transition={TACTILE_SPRING}
              className={`w-full ${secondaryBtnClass}`}
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
              <span>{isReloading ? 'Reloading...' : 'Force Reload'}</span>
            </motion.button>
          </div>
        </motion.form>

        {/* Change Admin PIN */}
        <motion.form
          onSubmit={handleSavePin}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...VIEW_TRANSITION, delay: 0.11 }}
          className="py-3 last:pb-0"
        >
          <label
            htmlFor="admin-change-pin-input"
            className={`block text-[12px] font-semibold uppercase tracking-wider ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            Admin PIN
          </label>

          <div className="mt-2 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                id="admin-change-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                autoComplete="new-password"
                value={newPin}
                onChange={(e) => handlePinChange(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                placeholder="New 4-digit PIN"
                className={`w-full h-10 pl-4 pr-11 text-xs font-sans tabular-nums tracking-[0.22em] placeholder:tracking-normal rounded-full border transition-colors focus:outline-none focus:ring-2 ${
                  isDark
                    ? 'bg-[#161514] text-stone-100 border-transparent placeholder-stone-500 focus:border-stone-500 focus:ring-stone-100/15'
                    : 'bg-[var(--lt-canvas)] text-stone-900 border-transparent placeholder-stone-400 focus:border-stone-900 focus:ring-stone-900/15'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={showPin ? 'Hide new PIN' : 'Show new PIN'}
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                  isDark
                    ? 'text-stone-400 hover:text-stone-200 hover:bg-white/[0.06] focus-visible:ring-stone-500'
                    : 'text-stone-500 hover:text-stone-900 hover:bg-black/[0.05] focus-visible:ring-stone-900'
                }`}
              >
                {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            <motion.button
              type="submit"
              disabled={(newPin.length !== 4 && !pinSavedSuccess) || isSavingPin}
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              transition={TACTILE_SPRING}
              className={`h-10 px-4 rounded-full font-semibold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer select-none transition-colors duration-200 disabled:opacity-45 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 ${
                isDark
                  ? 'bg-stone-100 text-stone-900 hover:bg-stone-200 focus-visible:ring-stone-400'
                  : 'bg-stone-900 text-white hover:bg-stone-800 focus-visible:ring-stone-900'
              }`}
            >
              {pinSavedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Updated</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isSavingPin ? 'Updating...' : 'Change PIN'}</span>
                </>
              )}
            </motion.button>
          </div>

          {pinError && (
            <p
              className={`mt-2 text-[12px] font-medium ${
                isDark ? 'text-[var(--dk-accent)]' : 'text-[var(--lt-accent)]'
              }`}
            >
              {pinError}
            </p>
          )}
        </motion.form>
      </div>

      {/* Pinned Bottom Action Bar */}
      <div
        className={`shrink-0 pt-3.5 border-t pb-[env(safe-area-inset-bottom)] sm:pb-0 transition-colors ${
          isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-3 mb-2.5 text-[12px] font-medium tabular-nums ${
            isDark ? 'text-stone-400' : 'text-stone-500'
          }`}
        >
          {reminderCopied ? (
            <span
              className={`inline-flex items-center gap-1.5 shrink-0 ${
                isDark ? 'text-emerald-400' : 'text-emerald-600'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Copied to clipboard</span>
            </span>
          ) : (
            <span className="shrink-0">Tomorrow · {tomorrowReminder.dateLabel}</span>
          )}
          <span className="truncate text-right">{tomorrowReminder.summaryLabel}</span>
        </div>

        <motion.a
          href={whatsappSendUrl}
          onClick={handleSendReminderClick}
          onPointerDown={(e) => e.stopPropagation()}
          whileHover={{ y: -1, scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          transition={TACTILE_SPRING}
          className={`group w-full h-[52px] px-6 rounded-full inline-flex items-center justify-between gap-3 text-sm border-0 outline-none transition-[background-color,box-shadow] duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            isDark
              ? 'bg-[#F5F5F4] text-stone-900 shadow-[0_2px_6px_rgba(0,0,0,0.28),0_8px_18px_-4px_rgba(0,0,0,0.36)] hover:bg-[#E7E5E4] focus-visible:ring-stone-400 focus-visible:ring-offset-[#282624]'
              : 'bg-stone-900 text-white [box-shadow:var(--lt-shadow-cta)] hover:bg-stone-800 focus-visible:ring-stone-900 focus-visible:ring-offset-[var(--lt-surface)]'
          }`}
        >
          <span className="font-bold leading-none whitespace-nowrap">Send Reminder</span>
          <ArrowUpRight className="w-4 h-4 opacity-70 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </motion.a>
      </div>
    </BottomSheetModal>
  );
};