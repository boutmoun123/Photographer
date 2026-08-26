export const CATEGORY_TEXT_SIZE_MIN = 80;
export const CATEGORY_TEXT_SIZE_MAX = 150;
export const CATEGORY_TEXT_SIZE_STEP = 5;
export const CATEGORY_TEXT_SIZE_DEFAULT = 100;

export function normalizeCategoryTextSize(value, fallback = CATEGORY_TEXT_SIZE_DEFAULT) {
  if (value === null || value === undefined || value === "") return fallback;

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;

  const stepped = Math.round(parsed / CATEGORY_TEXT_SIZE_STEP) * CATEGORY_TEXT_SIZE_STEP;
  return Math.min(CATEGORY_TEXT_SIZE_MAX, Math.max(CATEGORY_TEXT_SIZE_MIN, stepped));
}
