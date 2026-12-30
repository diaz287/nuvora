/**
 * Normalizes a warehouse code to match backend WarehousesService rules:
 * trims whitespace, uppercases, and returns null when empty.
 */
export function normalizeWarehouseCode(code?: string | null): string | null {
  const trimmed = code?.trim().toUpperCase();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}
