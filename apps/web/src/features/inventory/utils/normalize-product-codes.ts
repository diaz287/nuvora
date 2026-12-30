/**
 * Normalizes a variant SKU to match backend ProductsService rules:
 * trims surrounding whitespace and converts to uppercase.
 */
export function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase();
}

/**
 * Normalizes a variant barcode to match backend ProductsService rules:
 * trims surrounding whitespace and returns null when empty.
 */
export function normalizeBarcode(barcode?: string | null): string | null {
  if (barcode === undefined || barcode === null) return null;
  const trimmed = barcode.trim();
  return trimmed.length > 0 ? trimmed : null;
}
