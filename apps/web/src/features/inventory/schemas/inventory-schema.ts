import { z } from "zod";
import { isPositiveQuantityString } from "../utils/format-quantity";

const nonNegativePriceSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(\.\d{1,2})?$/,
    "Selling price must be a non-negative decimal with up to 2 decimal places",
  );

const nonNegativeStockSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(\.\d{1,3})?$/,
    "Minimum stock must be a non-negative decimal with up to 3 decimal places",
  );

export const positiveQuantitySchema = z
  .string()
  .trim()
  .regex(
    /^\d+(\.\d{1,3})?$/,
    "Quantity must be a positive decimal with up to 3 decimal places",
  )
  .refine(isPositiveQuantityString, "Quantity must be greater than zero");

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(100, "Category name must be at most 100 characters"),
  description: z.string().trim().max(1000).optional(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const warehouseFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Warehouse name must be at least 2 characters")
    .max(120, "Warehouse name must be at most 120 characters"),
  code: z.string().trim().max(50).optional(),
  address: z.string().trim().max(1000).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type WarehouseFormValues = z.infer<typeof warehouseFormSchema>;

export const productVariantFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Variant name is required")
    .max(150, "Variant name must be at most 150 characters"),
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required")
    .max(100, "SKU must be at most 100 characters"),
  barcode: z.string().trim().max(100).optional(),
  sellingPrice: nonNegativePriceSchema,
  minStock: nonNegativeStockSchema,
  isDefault: z.boolean(),
});

export type ProductVariantFormValues = z.infer<typeof productVariantFormSchema>;

export const variantFormSchema = productVariantFormSchema.extend({
  status: z.enum(["ACTIVE", "ARCHIVED"]),
});

export type VariantFormValues = z.infer<typeof variantFormSchema>;

export const createProductFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Product name must be at least 2 characters")
      .max(150, "Product name must be at most 150 characters"),
    description: z.string().trim().max(2000).optional(),
    baseUnit: z
      .string()
      .trim()
      .min(1, "Base unit is required")
      .max(20, "Base unit must be at most 20 characters"),
    categoryId: z.string().uuid().or(z.literal("")).optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]),
    variants: z
      .array(productVariantFormSchema)
      .min(1, "Product must have at least one variant"),
  })
  .superRefine((data, ctx) => {
    const defaultCount = data.variants.filter((v) => v.isDefault).length;
    if (defaultCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Exactly one variant must be marked as default",
        path: ["variants"],
      });
    }

    const seenSkus = new Set<string>();
    const seenBarcodes = new Set<string>();
    data.variants.forEach((v, idx) => {
      const normalized = v.sku.trim().toUpperCase();
      if (seenSkus.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate SKU "${normalized}" in form`,
          path: ["variants", idx, "sku"],
        });
      }
      seenSkus.add(normalized);

      const barcode = v.barcode?.trim() ?? "";
      if (barcode) {
        if (seenBarcodes.has(barcode)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate barcode "${barcode}" in form`,
            path: ["variants", idx, "barcode"],
          });
        }
        seenBarcodes.add(barcode);
      }
    });
  });

export type CreateProductFormValues = z.infer<typeof createProductFormSchema>;

export const updateProductFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(150, "Product name must be at most 150 characters"),
  description: z.string().trim().max(2000).optional(),
  baseUnit: z
    .string()
    .trim()
    .min(1, "Base unit is required")
    .max(20, "Base unit must be at most 20 characters"),
  categoryId: z.string().uuid().or(z.literal("")).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]),
});

export type UpdateProductFormValues = z.infer<typeof updateProductFormSchema>;

export const stockOperationFormSchema = z.object({
  warehouseId: z.string().uuid("Select a valid warehouse"),
  variantId: z.string().uuid("Select a valid product variant"),
  quantity: positiveQuantitySchema,
  referenceType: z.string().trim().max(50).optional(),
  referenceId: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
});

export type StockOperationFormValues = z.infer<typeof stockOperationFormSchema>;

export const stockAdjustmentFormSchema = z.object({
  warehouseId: z.string().uuid("Select a valid warehouse"),
  variantId: z.string().uuid("Select a valid product variant"),
  quantity: positiveQuantitySchema,
  referenceType: z.string().trim().max(50).optional(),
  referenceId: z.string().trim().max(100).optional(),
  note: z
    .string()
    .trim()
    .min(3, "Adjustment reason must be at least 3 characters")
    .max(1000),
});

export type StockAdjustmentFormValues = z.infer<
  typeof stockAdjustmentFormSchema
>;

export const createTransferFormSchema = z
  .object({
    sourceWarehouseId: z.string().uuid("Select a source warehouse"),
    destinationWarehouseId: z.string().uuid("Select a destination warehouse"),
    referenceNumber: z.string().trim().max(100).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .refine((data) => data.sourceWarehouseId !== data.destinationWarehouseId, {
    message: "Source and destination warehouses must be different",
    path: ["destinationWarehouseId"],
  });

export type CreateTransferFormValues = z.infer<typeof createTransferFormSchema>;

export const transferItemFormSchema = z.object({
  variantId: z.string().uuid("Select a product variant"),
  quantity: positiveQuantitySchema,
});

export type TransferItemFormValues = z.infer<typeof transferItemFormSchema>;
