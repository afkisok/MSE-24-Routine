import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';
import { TACTILE_SPRING, VIEW_TRANSITION } from '../utils/springs';
import { buildWhatsAppUrl } from '../utils/whatsappContact';

interface CrContactModalProps {
  crWhatsApp: string;
  acrWhatsApp: string;
  crName?: string;
  acrName?: string;
  onClose: () => void;
  theme?: 'light' | 'dark';
}

export const CrContactModal: React.FC<CrContactModalProps> = ({
  crWhatsApp,
  acrWhatsApp,
  crName = '',
  acrName = '',
  onClose,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';
  const crUrl = buildWhatsAppUrl(crWhatsApp);
  const acrUrl = buildWhatsAppUrl(acrWhatsApp);

  if (!crUrl && !acrUrl) return null;

  const actions: Array<{
    id: 'cr' | 'acr';
    name: string;
    roleLabel: 'CR' | 'ACR';
    href: string;
  }> = [];
  if (crUrl) {
    actions.push({
      id: 'cr',
      name: crName.trim(),
      roleLabel: 'CR',
      href: crUrl,
    });
  }
  if (acrUrl) {
    actions.push({
      id: 'acr',
      name: acrName.trim(),
      roleLabel: 'ACR',
      href: acrUrl,
    });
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
              isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'
            }`}
          >
            <div
              className={`text-[12px] font-semibold uppercase tracking-wider leading-snug ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              Contact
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
        className={`text-lg sm:text-xl font-bold tracking-tight leading-snug text-balance mb-4 ${
          isDark ? 'text-stone-100' : 'text-stone-900'
        }`}
      >
        Reach your representatives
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
            className={`group w-full h-[52px] px-6 rounded-full inline-flex items-center justify-between gap-3 text-sm border-0 outline-none transition-[background-color,box-shadow] duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
              isDark
                ? 'bg-[#F5F5F4] text-stone-900 shadow-[0_2px_6px_rgba(0,0,0,0.28),0_8px_18px_-4px_rgba(0,0,0,0.36)] hover:bg-[#E7E5E4] focus-visible:ring-stone-400 focus-visible:ring-offset-[#282624]'
                : 'bg-stone-900 text-white shadow-[0_2px_6px_rgba(42,26,20,0.08),0_8px_18px_-4px_rgba(42,26,20,0.1)] hover:bg-stone-800 focus-visible:ring-stone-900 focus-visible:ring-offset-[#FFFDFB]'
            }`}
          >
            <span className="leading-none truncate">
              {action.name ? (
                <>
                  <span className="font-bold">{action.name}</span>
                  <span className="font-normal opacity-75"> - {action.roleLabel}</span>
                </>
              ) : (
                <span className="font-bold">Message {action.roleLabel}</span>
              )}
            </span>
            <ArrowUpRight className="w-4 h-4 opacity-70 shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </motion.a>
        ))}
      </motion.div>
    </BottomSheetModal>
  );
};
