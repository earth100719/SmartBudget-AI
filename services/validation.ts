import { ExpenseCategory } from '../types.ts';

// Shared constants synced verbatim with firebase-blueprint.json and firestore.rules
export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX_LENGTH: 128,
  FULL_NAME_MAX_LENGTH: 120,
  CATEGORY_MAX_LENGTH: 80,
  DESCRIPTION_MAX_LENGTH: 200,
  DATE_MAX_LENGTH: 40,
  MONTH_NAME_MAX_LENGTH: 80,
  SAVED_AT_MAX_LENGTH: 40,
  MAX_AMOUNT: 1_000_000_000,
  MAX_HISTORY_EXPENSES: 100,
} as const;

export const ALLOWED_CATEGORIES: readonly string[] = Object.values(ExpenseCategory);

export function isValidDocId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= VALIDATION_LIMITS.ID_MAX_LENGTH &&
    VALIDATION_LIMITS.ID_PATTERN.test(id)
  );
}

export function clampString(value: string, fallback: string, maxLength: number): string {
  const trimmed = (value ?? '').trim();
  const safe = trimmed.length > 0 ? trimmed : fallback;
  return safe.slice(0, maxLength);
}

export function sanitizeAmount(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.round(value * 100) / 100, VALIDATION_LIMITS.MAX_AMOUNT);
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  const raw = `${prefix}_${Date.now()}_${rand}`;
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, VALIDATION_LIMITS.ID_MAX_LENGTH);
}
