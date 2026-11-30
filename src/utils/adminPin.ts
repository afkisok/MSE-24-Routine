const ADMIN_PIN_STORAGE_KEY = 'mse_routine_admin_pin';
export const DEFAULT_ADMIN_PIN = '2024';

export function isValidAdminPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function getStoredAdminPin(): string {
  try {
    if (typeof window === 'undefined') return DEFAULT_ADMIN_PIN;
    const saved = window.localStorage.getItem(ADMIN_PIN_STORAGE_KEY);
    if (saved && isValidAdminPin(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return DEFAULT_ADMIN_PIN;
}

export function saveStoredAdminPin(newPin: string): boolean {
  const cleaned = newPin.trim();
  if (!isValidAdminPin(cleaned)) return false;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ADMIN_PIN_STORAGE_KEY, cleaned);
    }
    return true;
  } catch {
    return false;
  }
}

export function verifyAdminPin(candidate: string): boolean {
  return candidate === getStoredAdminPin();
}
