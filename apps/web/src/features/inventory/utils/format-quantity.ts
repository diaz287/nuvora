const DECIMAL_3DP_PATTERN = /^-?\d+(?:\.\d{1,3})?$/;
const NON_NEGATIVE_DECIMAL_3DP_PATTERN = /^\d+(?:\.\d{1,3})?$/;
const NON_NEGATIVE_DECIMAL_2DP_PATTERN = /^\d+(?:\.\d{1,2})?$/;

/**
 * Generates a unique idempotency key for stock and transfer mutations.
 * Uses crypto.randomUUID() when available, falling back to a timestamp + random token.
 */
export function generateIdempotencyKey(prefix = "inv"): string {
  const safePrefix = prefix.trim() || "inv";
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${safePrefix}-${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  return `${safePrefix}-${Date.now()}-${randomPart}`;
}

/**
 * Formats a decimal string to exactly 3 decimal places using pure string manipulation
 * (zero JavaScript floating-point arithmetic).
 */
export function formatQuantity(
  value: string | null | undefined,
  options?: { signed?: boolean },
): string {
  if (value === null || value === undefined) return "0.000";
  const raw = value.trim();
  if (!DECIMAL_3DP_PATTERN.test(raw)) return raw || "0.000";

  const isNegative = raw.startsWith("-");
  const unsigned = isNegative ? raw.slice(1) : raw;
  const [intPartRaw, fracPartRaw = ""] = unsigned.split(".");
  const intPart = intPartRaw.replace(/^0+(?=\d)/, "") || "0";
  const fracPart = fracPartRaw.padEnd(3, "0").slice(0, 3);
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  const isZero = intPart === "0" && fracPart === "000";
  if (isNegative && !isZero) {
    return `-${formattedInt}.${fracPart}`;
  }
  if (options?.signed && !isZero) {
    return `+${formattedInt}.${fracPart}`;
  }
  return `${formattedInt}.${fracPart}`;
}

/**
 * Formats a decimal currency string (up to 2 decimal places) without float conversion.
 */
export function formatSellingPrice(
  value: string | null | undefined,
  currencyPrefix = "Rp ",
): string {
  if (value === null || value === undefined) return `${currencyPrefix}0.00`;
  const raw = value.trim();
  if (!NON_NEGATIVE_DECIMAL_2DP_PATTERN.test(raw)) return raw || "0.00";

  const [intPartRaw, fracPartRaw = ""] = raw.split(".");
  const intPart = intPartRaw.replace(/^0+(?=\d)/, "") || "0";
  const fracPart = fracPartRaw.padEnd(2, "0").slice(0, 2);
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${currencyPrefix}${formattedInt}.${fracPart}`;
}

/**
 * Checks whether a decimal string represents a strictly positive quantity (<= 3 decimals)
 * without converting to JS float.
 */
export function isPositiveQuantityString(value: string): boolean {
  const trimmed = value.trim();
  if (!NON_NEGATIVE_DECIMAL_3DP_PATTERN.test(trimmed)) return false;
  const [intPart, fracPart = ""] = trimmed.split(".");
  const normalizedInt = intPart.replace(/^0+/, "");
  const normalizedFrac = fracPart.replace(/0+$/, "");
  return normalizedInt.length > 0 || normalizedFrac.length > 0;
}

/**
 * Normalizes a non-negative decimal string to exact 3 decimal places for display/comparison.
 */
export function normalizeDecimal3(value: string): string {
  const trimmed = value.trim();
  if (!NON_NEGATIVE_DECIMAL_3DP_PATTERN.test(trimmed)) return trimmed;
  const [intPartRaw, fracPartRaw = ""] = trimmed.split(".");
  const intPart = intPartRaw.replace(/^0+(?=\d)/, "") || "0";
  const fracPart = fracPartRaw.padEnd(3, "0").slice(0, 3);
  return `${intPart}.${fracPart}`;
}
