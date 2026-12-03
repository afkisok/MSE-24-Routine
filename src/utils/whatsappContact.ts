export const CR_WHATSAPP_STORAGE_KEY = 'admin_cr_whatsapp';
export const ACR_WHATSAPP_STORAGE_KEY = 'admin_acr_whatsapp';
export const CR_NAME_STORAGE_KEY = 'admin_cr_name';
export const ACR_NAME_STORAGE_KEY = 'admin_acr_name';

const WHATSAPP_PREFILL_TEXT = 'Hey, regarding the MSE 24 routine: ';

/**
 * Normalizes a WhatsApp phone number or username by stripping leading `@`, `+`,
 * spaces, and dashes (as well as internal spaces/dashes) for a clean wa.me link.
 */
export function sanitizeWhatsAppHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^[@+\s-]+/, '')
    .replace(/[\s-]+/g, '');
}

/**
 * Builds a pre-filled WhatsApp click-to-chat URL, or returns null when empty.
 */
export function buildWhatsAppUrl(raw: string): string | null {
  const cleaned = sanitizeWhatsAppHandle(raw);
  if (!cleaned) return null;
  return `https://wa.me/${encodeURIComponent(cleaned)}?text=${encodeURIComponent(
    WHATSAPP_PREFILL_TEXT
  )}`;
}
