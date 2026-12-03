import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';
import { TACTILE_SPRING, VIEW_TRANSITION } from '../utils/springs';
import { buildWhatsAppUrl } from '../utils/whatsappContact';

interface CrContactModalProps {
  crWhatsApp: string;
  acrWhatsApp: string;
  onClose: () => void;
  theme?: 'light' | 'dark';
}

export const CrContactModal: React.FC<CrContactModalProps> = ({
  crWhatsApp,
  acrWhatsApp,
  onClose,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';
  const crUrl = buildWhatsAppUrl(crWhatsApp);
  const acrUrl = buildWhatsAppUrl(acrWhatsApp);

  if (!crUrl && !acrUrl) return null;

  const title =
    crUrl && acrUrl
      ? 'Contact CR & ACR'
      : crUrl
      ? 'Contact CR'
      : 'Contact ACR';

  const actions: Array<{ id: 'cr' | 'acr'; label: string; href: string }> = [];
  if (crUrl) {
    actions.push({ id: 'cr', label: 'Message CR', href: crUrl });
  }
  if (acrUrl) {
    actions.push({ id: 'acr', label: 'Message ACR', href: acrUrl });
  }

  return (
    <BottomSheetModal
      onClose={onClose}
      theme={theme}
      ariaLabelledBy="contact-modal-title"
      sheetClassName="p-5 sm:p-6 overflow-y-auto no-scrollbar"
      renderHeader={(grabHandle) => (
        <>
          {grabHandle}

          <div
            className={`pb-4 mb-4 border-b transition-colors ${
              isDark ? 'border-stone-800' : 'border-stone-200'
            }`}
          >
            <div
              className={`text-[11px] font-semibold uppercase tracking-wider leading-snug ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              MSE &apos;24
            </div>
          </div>
        </>
      )}
    >
      <motion.h2
        id="contact-modal-title"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...VIEW_TRANSITION, delay: 0.04 }}
        className={`text-lg sm:text-xl font-bold tracking-tight leading-snug mb-4 ${
          isDark ? 'text-stone-100' : 'text-stone-900'
        }`}
      >
        {title}
      </motion.h2>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...VIEW_TRANSITION, delay: 0.08 }}
        className="flex flex-col gap-2.5 pb-[env(safe-area-inset-bottom)] sm:pb-0"
      >
        {actions.map((action) => (
          <motion.a
            key={action.id}
            href={action.href}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            transition={TACTILE_SPRING}
            className={`w-full h-12 px-5 rounded-full inline-flex items-center justify-between gap-3 text-sm font-semibold transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 ${
              isDark
                ? 'bg-[#2A2927] text-stone-100 border border-white/[0.08] hover:bg-[#33312E] focus-visible:ring-stone-400'
                : 'bg-stone-900 text-white hover:bg-stone-800 focus-visible:ring-stone-900'
            }`}
          >
            <span className="leading-none">{action.label}</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium opacity-70 shrink-0 leading-none">
              <span>WhatsApp</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </motion.a>
        ))}
      </motion.div>
    </BottomSheetModal>
  );
};
