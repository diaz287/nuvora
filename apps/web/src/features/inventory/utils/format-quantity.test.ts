import { describe, expect, it } from "vitest";
import {
  formatQuantity,
  formatSellingPrice,
  generateIdempotencyKey,
  isPositiveQuantityString,
  normalizeDecimal3,
} from "./format-quantity";

describe("format-quantity utils", () => {
  it("formats decimal strings to exactly 3 decimal places without float drift", () => {
    expect(formatQuantity("0")).toBe("0.000");
    expect(formatQuantity("10.5")).toBe("10.500");
    expect(formatQuantity("1234567.8")).toBe("1,234,567.800");
    expect(formatQuantity("-3.25")).toBe("-3.250");
    expect(formatQuantity("5.25", { signed: true })).toBe("+5.250");
    expect(formatQuantity("-5.25", { signed: true })).toBe("-5.250");
    expect(formatQuantity("0.000", { signed: true })).toBe("0.000");
    expect(formatQuantity("999999999999999.123")).toBe(
      "999,999,999,999,999.123",
    );
  });

  it("formats selling price strings to 2 decimal places", () => {
    expect(formatSellingPrice("25000")).toBe("Rp 25,000.00");
    expect(formatSellingPrice("75000.5")).toBe("Rp 75,000.50");
    expect(formatSellingPrice(null)).toBe("Rp 0.00");
  });

  it("validates strictly positive decimal quantity strings", () => {
    expect(isPositiveQuantityString("0.001")).toBe(true);
    expect(isPositiveQuantityString("10")).toBe(true);
    expect(isPositiveQuantityString("0")).toBe(false);
    expect(isPositiveQuantityString("0.000")).toBe(false);
    expect(isPositiveQuantityString("-1")).toBe(false);
    expect(isPositiveQuantityString("1.2345")).toBe(false);
  });

  it("normalizes decimal strings to 3 decimal places", () => {
    expect(normalizeDecimal3("007.5")).toBe("7.500");
    expect(normalizeDecimal3("10")).toBe("10.000");
  });

  it("generates unique prefixed idempotency keys", () => {
    const k1 = generateIdempotencyKey("stock-in");
    const k2 = generateIdempotencyKey("stock-in");
    expect(k1.startsWith("stock-in-")).toBe(true);
    expect(k1).not.toBe(k2);
  });
});
