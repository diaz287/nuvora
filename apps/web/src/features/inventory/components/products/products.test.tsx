import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/errors";
import { inventoryKeys } from "../../hooks/inventory-keys";
import { inventoryApi } from "../../services/inventory-api";
import type { Category, Product } from "../../types/inventory.types";
import { normalizeBarcode, normalizeSku } from "../../utils/normalize-product-codes";
import { ProductsPageContent } from "./products-page-content";

vi.mock("../../services/inventory-api", () => ({
  inventoryApi: {
    listProducts: vi.fn(),
    getProduct: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    archiveProduct: vi.fn(),
    listCategories: vi.fn(),
  },
}));

const sampleCategory: Category = {
  id: "00000000-0000-4000-8000-000000000010",
  organizationId: "org-1",
  name: "Coffee",
  description: null,
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  deletedAt: null,
};

const sampleProduct: Product = {
  id: "prod-1",
  organizationId: "org-1",
  categoryId: sampleCategory.id,
  name: "Kopi Arabika",
  description: "Single origin beans",
  baseUnit: "pcs",
  status: "ACTIVE",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  deletedAt: null,
  category: { id: sampleCategory.id, name: "Coffee" },
  variants: [
    {
      id: "var-1",
      organizationId: "org-1",
      productId: "prod-1",
      name: "Default",
      sku: "KOPI-ARB-001",
      barcode: "8991234567890",
      attributes: null,
      sellingPrice: "25000.00",
      minStock: "5.000",
      isDefault: true,
      status: "ACTIVE",
      createdAt: "2026-12-28T00:00:00.000Z",
      updatedAt: "2026-12-28T00:00:00.000Z",
      deletedAt: null,
    },
  ],
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
  return { ...rendered, queryClient, invalidateSpy };
}

describe("normalize-product-codes", () => {
  it("normalizes SKU and barcode matching backend rules", () => {
    expect(normalizeSku("  kopi-001 ")).toBe("KOPI-001");
    expect(normalizeBarcode("  899001  ")).toBe("899001");
    expect(normalizeBarcode("   ")).toBeNull();
    expect(normalizeBarcode(null)).toBeNull();
  });
});

describe("ProductsPageContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [sampleCategory],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  });

  it("renders loading skeleton, error retry, and empty state", async () => {
    vi.mocked(inventoryApi.listProducts)
      .mockRejectedValueOnce(
        new ApiClientError({
          status: 500,
          code: "SERVER_ERROR",
          message: "Failed",
        }),
      )
      .mockResolvedValueOnce({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

    const user = userEvent.setup();
    renderWithProviders(<ProductsPageContent />);
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const retryBtn = await screen.findByRole("button", { name: "Try Again" });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText("No products yet")).toBeInTheDocument();
    });
  });

  it("supports search, category filtering, and server-side pagination", async () => {
    vi.mocked(inventoryApi.listProducts).mockResolvedValue({
      items: [sampleProduct],
      pagination: { page: 1, limit: 20, total: 35, totalPages: 2 },
    });

    const user = userEvent.setup();
    renderWithProviders(<ProductsPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Kopi Arabika").length).toBeGreaterThan(0);
    });

    await user.selectOptions(
      screen.getByLabelText("Filter products by category"),
      sampleCategory.id,
    );
    await waitFor(() => {
      expect(inventoryApi.listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ categoryId: sampleCategory.id, page: 1 }),
      );
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(inventoryApi.listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      );
    });

    await user.type(screen.getByLabelText("Search products"), "kopi");
    await waitFor(() => {
      expect(inventoryApi.listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "kopi", page: 1 }),
      );
    });
  });

  it("validates create product form and creates a simple product with normalized SKU", async () => {
    vi.mocked(inventoryApi.listProducts).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    vi.mocked(inventoryApi.createProduct).mockResolvedValue(sampleProduct);

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithProviders(<ProductsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("No products yet")).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole("button", { name: /New Product/i })[0]);
    await user.click(screen.getByRole("button", { name: "Create Product" }));

    expect(
      await screen.findByText("Product name must be at least 2 characters"),
    ).toBeInTheDocument();
    expect(screen.getByText("SKU is required")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Product Name/i), "Kopi Arabika");
    await user.selectOptions(
      screen.getByLabelText(/^Category$/i),
      sampleCategory.id,
    );
    await user.type(screen.getByLabelText(/^SKU/i), "  kopi-arb-001 ");
    const priceInput = screen.getByLabelText(/Selling Price/i);
    await user.clear(priceInput);
    await user.type(priceInput, "25000");
    const minStockInput = screen.getByLabelText(/Min Stock/i);
    await user.clear(minStockInput);
    await user.type(minStockInput, "5");

    expect(screen.getByText("Saved as: KOPI-ARB-001")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create Product" }));

    await waitFor(() => {
      expect(inventoryApi.createProduct).toHaveBeenCalledWith({
        name: "Kopi Arabika",
        baseUnit: "pcs",
        status: "ACTIVE",
        categoryId: sampleCategory.id,
        variants: [
          {
            name: "Default",
            sku: "KOPI-ARB-001",
            sellingPrice: "25000",
            minStock: "5",
            isDefault: true,
          },
        ],
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.products(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.productDetail("prod-1"),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.overview(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.alertsAll(),
    });
  }, 15000);

  it("validates duplicate SKU/barcode in multi-variant form and creates product with switched default", async () => {
    vi.mocked(inventoryApi.listProducts).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    vi.mocked(inventoryApi.createProduct).mockResolvedValue({
      ...sampleProduct,
      id: "prod-2",
      name: "Kaos Nuvora",
    });

    const user = userEvent.setup();
    renderWithProviders(<ProductsPageContent />);

    await waitFor(() => {
      expect(screen.getByText("No products yet")).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole("button", { name: /New Product/i })[0]);
    await user.type(screen.getByLabelText(/Product Name/i), "Kaos Nuvora");

    // Fill variant 1
    const sku1 = screen.getByLabelText("SKU *", {
      selector: "#variant-sku-0",
    });
    await user.type(sku1, "kaos-m");
    await user.type(
      screen.getByLabelText("Barcode", { selector: "#variant-barcode-0" }),
      "899001",
    );

    // Add variant 2 with duplicate SKU & barcode first
    await user.click(screen.getByRole("button", { name: /Add Variant/i }));
    await user.type(
      screen.getByLabelText("Variant Name *", { selector: "#variant-name-1" }),
      "Black - L",
    );
    const sku2 = screen.getByLabelText("SKU *", {
      selector: "#variant-sku-1",
    });
    await user.type(sku2, "KAOS-M");
    const barcode2 = screen.getByLabelText("Barcode", {
      selector: "#variant-barcode-1",
    });
    await user.type(barcode2, "899001");

    await user.click(screen.getByRole("button", { name: "Create Product" }));
    expect(
      await screen.findByText('Duplicate SKU "KAOS-M" in form'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Duplicate barcode "899001" in form'),
    ).toBeInTheDocument();

    // Fix duplicates and switch default to Variant 2
    await user.clear(sku2);
    await user.type(sku2, "kaos-l");
    await user.clear(barcode2);
    await user.type(barcode2, "899002");
    await user.click(screen.getByRole("radio", { name: /Variant 2/i }));

    await user.click(screen.getByRole("button", { name: "Create Product" }));

    await waitFor(() => {
      expect(inventoryApi.createProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Kaos Nuvora",
          variants: [
            expect.objectContaining({ sku: "KAOS-M", isDefault: false }),
            expect.objectContaining({
              name: "Black - L",
              sku: "KAOS-L",
              barcode: "899002",
              isDefault: true,
            }),
          ],
        }),
      );
    });
  }, 15000);

  it("edits only modified fields and displays 409 error when archiving product with positive stock", async () => {
    vi.mocked(inventoryApi.listProducts).mockResolvedValue({
      items: [sampleProduct],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.updateProduct).mockResolvedValue({
      ...sampleProduct,
      description: null,
    });
    vi.mocked(inventoryApi.archiveProduct).mockRejectedValueOnce(
      new ApiClientError({
        status: 409,
        code: "CONFLICT",
        message:
          "Cannot archive a product that still has positive stock. Adjust or transfer stock first.",
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<ProductsPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Kopi Arabika").length).toBeGreaterThan(0);
    });

    // Edit: only clear description
    await user.click(screen.getByRole("button", { name: "Edit Kopi Arabika" }));
    const descInput = screen.getByLabelText(/Description/i);
    await user.clear(descInput);
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(inventoryApi.updateProduct).toHaveBeenCalledWith("prod-1", {
        description: null,
      });
    });

    // Archive rejected with 409
    await user.click(
      screen.getByRole("button", { name: "Archive Kopi Arabika" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Archive Product" }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/Cannot archive a product that still has positive stock/i)
          .length,
      ).toBeGreaterThan(0);
    });
  }, 15000);
});
