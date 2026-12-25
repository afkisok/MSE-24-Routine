import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { generateSingleFileHtml } from '../utils/singleFileHtmlGenerator';
import { Copy, Download, Check } from 'lucide-react';
import { TACTILE_SPRING } from '../utils/springs';

interface StandaloneHtmlExporterProps {
  isOpen: boolean;
  onClose: () => void;
  theme?: 'light' | 'dark';
}

export const StandaloneHtmlExporter: React.FC<StandaloneHtmlExporterProps> = ({
  isOpen,
  onClose,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';
  const [copied, setCopied] = useState(false);
  const [htmlContent, setHtmlContent] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setHtmlContent(generateSingleFileHtml());
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleCopy = () => {
    navigator.clipboard.writeText(htmlContent);
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = null;
      setCopied(false);
    }, 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mse-24-routine.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
      aria-labelledby="exporter-dialog-title"
      className={`native-modal-dialog w-[calc(100%-2rem)] max-w-2xl m-auto p-0 rounded-3xl max-h-[90vh] select-none overflow-hidden ${
        isDark
          ? 'bg-[#282624] border-0 text-stone-100 shadow-[0_6px_18px_rgba(0,0,0,0.36),0_20px_48px_-10px_rgba(0,0,0,0.62),0_36px_80px_-16px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.08)]'
          : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_4px_14px_rgba(42,26,20,0.045),0_16px_40px_-8px_rgba(42,26,20,0.12),0_32px_72px_-16px_rgba(42,26,20,0.16)]'
      }`}
    >
      <div className="w-full p-5 sm:p-6 flex flex-col max-h-[90vh]">
        {/* Flat Uppercase Eyebrow Strip */}
        <div
          className={`flex items-center justify-between gap-4 pb-4 mb-4 border-b transition-colors ${
            isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'
          }`}
        >
          <span
            className={`text-[12px] font-semibold uppercase tracking-wider ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            Export
          </span>
          <span
            className={`text-[12px] font-medium font-sans ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            Single-file HTML
          </span>
        </div>

        <h2
          id="exporter-dialog-title"
          className={`text-lg sm:text-xl font-bold tracking-tight leading-snug mb-2 ${
            isDark ? 'text-stone-100' : 'text-stone-900'
          }`}
        >
          Standalone Routine HTML
        </h2>

        <p className={`text-xs mb-4 leading-relaxed ${isDark ? 'text-stone-400' : 'text-stone-600'}`}>
          Self-contained distribution bundle with the 08:00–17:00 routine timeline, live CSV sync engine, exam highlights, and detail sheets in a single runnable HTML file.
        </p>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <motion.button
            type="button"
            onClick={handleCopy}
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            transition={TACTILE_SPRING}
            className={`h-10 px-4 text-xs rounded-xl cursor-pointer font-sans font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              isDark
                ? 'bg-stone-100 hover:bg-stone-200 text-stone-900 focus-visible:ring-stone-400'
                : 'bg-stone-900 hover:bg-stone-800 text-white focus-visible:ring-stone-900'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy HTML</span>
              </>
            )}
          </motion.button>

          <motion.button
            type="button"
            onClick={handleDownload}
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.97 }}
            transition={TACTILE_SPRING}
            className={`h-10 px-4 text-xs rounded-xl border cursor-pointer font-sans font-medium inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 ${
              isDark
                ? 'bg-[#302E2B] border-transparent hover:bg-[#383532] text-stone-200 hover:text-stone-100 focus-visible:ring-stone-500'
                : 'bg-[#F6EFE8] border-transparent hover:bg-[#EDE0D4] text-stone-700 hover:text-stone-900 focus-visible:ring-stone-900'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .html</span>
          </motion.button>
        </div>

        {/* Code Preview */}
        <div
          className={`flex-1 min-h-[200px] overflow-hidden rounded-xl p-4 font-mono text-[12px] border transition-colors ${
            isDark
              ? 'border-transparent bg-[#161514] text-stone-300'
              : 'border-transparent bg-[#F6EFE8] text-stone-700'
          }`}
        >
          <pre
            data-modal-scrollable="true"
            className="overflow-y-auto no-scrollbar overscroll-contain overscroll-x-none touch-pan-y max-h-[240px] leading-relaxed select-all"
          >
            {htmlContent.slice(0, 2200)}
            {'\n... (complete standalone HTML included)'}
          </pre>
        </div>

        <div
          className={`mt-4 pt-4 flex items-center justify-between text-[12px] font-sans border-t transition-colors ${
            isDark ? 'border-white/[0.075] text-stone-500' : 'border-black/[0.06] text-stone-400'
          }`}
        >
          <span>Ready for offline viewing or static hosting.</span>
        </div>
      </div>
    </dialog>
  );
};
