import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/errors";
import { inventoryKeys } from "../../hooks/inventory-keys";
import { inventoryApi } from "../../services/inventory-api";
import type { Product } from "../../types/inventory.types";
import { ProductDetailContent } from "./product-detail-content";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock("../../services/inventory-api", () => ({
  inventoryApi: {
    getProduct: vi.fn(),
    updateProduct: vi.fn(),
    archiveProduct: vi.fn(),
    addVariant: vi.fn(),
    updateVariant: vi.fn(),
    archiveVariant: vi.fn(),
    listCategories: vi.fn(),
  },
}));

const twoVariantProduct: Product = {
  id: "prod-1",
  organizationId: "org-1",
  categoryId: null,
  name: "Kaos Nuvora",
  description: "Cotton combed 30s",
  baseUnit: "pcs",
  status: "ACTIVE",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  deletedAt: null,
  category: null,
  variants: [
    {
      id: "var-1",
      organizationId: "org-1",
      productId: "prod-1",
      name: "Black - M",
      sku: "KAOS-BLK-M",
      barcode: "899111",
      attributes: null,
      sellingPrice: "75000.00",
      minStock: "5.000",
      isDefault: true,
      status: "ACTIVE",
      createdAt: "2026-12-28T00:00:00.000Z",
      updatedAt: "2026-12-28T00:00:00.000Z",
      deletedAt: null,
    },
    {
      id: "var-2",
      organizationId: "org-1",
      productId: "prod-1",
      name: "Black - L",
      sku: "KAOS-BLK-L",
      barcode: null,
      attributes: null,
      sellingPrice: "79000.00",
      minStock: "3.000",
      isDefault: false,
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

describe("ProductDetailContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
    });
  });

  it("renders loading skeleton and error retry state", async () => {
    vi.mocked(inventoryApi.getProduct).mockRejectedValueOnce(
      new ApiClientError({
        status: 404,
        code: "NOT_FOUND",
        message: "Product not found",
      }),
    );

    renderWithProviders(<ProductDetailContent productId="prod-missing" />);
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    expect(await screen.findByText("Product not found")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Try Again" }),
    ).toBeInTheDocument();
  });

  it("adds a variant, surfaces backend duplicate SKU 409, and invalidates queries", async () => {
    vi.mocked(inventoryApi.getProduct).mockResolvedValue(twoVariantProduct);
    vi.mocked(inventoryApi.addVariant)
      .mockRejectedValueOnce(
        new ApiClientError({
          status: 409,
          code: "CONFLICT",
          message: 'SKU "KAOS-BLK-M" already exists in this organization',
        }),
      )
      .mockResolvedValueOnce({
        ...twoVariantProduct.variants[1],
        id: "var-3",
        name: "Black - XL",
        sku: "KAOS-BLK-XL",
      });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithProviders(
      <ProductDetailContent productId="prod-1" />,
    );

    await waitFor(() => {
      expect(screen.getByText("Kaos Nuvora")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Add Variant/i }));
    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Variant Name/i),
      "Black - XL",
    );
    await user.type(within(dialog).getByLabelText(/^SKU/i), "kaos-blk-m");
    await user.click(
      within(dialog).getByRole("button", { name: "Add Variant" }),
    );

    expect(
      await within(dialog).findByText(
        'SKU "KAOS-BLK-M" already exists in this organization',
      ),
    ).toBeInTheDocument();

    const skuInput = within(dialog).getByLabelText(/^SKU/i);
    await user.clear(skuInput);
    await user.type(skuInput, "  kaos-blk-xl ");
    await user.click(
      within(dialog).getByRole("button", { name: "Add Variant" }),
    );

    await waitFor(() => {
      expect(inventoryApi.addVariant).toHaveBeenLastCalledWith("prod-1", {
        name: "Black - XL",
        sku: "KAOS-BLK-XL",
        sellingPrice: "0",
        minStock: "0",
        isDefault: false,
        status: "ACTIVE",
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.products(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.productDetail("prod-1"),
    });
  }, 15000);

  it("switches default variant and disables archiving the default variant", async () => {
    vi.mocked(inventoryApi.getProduct).mockResolvedValue(twoVariantProduct);
    vi.mocked(inventoryApi.updateVariant).mockResolvedValue({
      ...twoVariantProduct.variants[1],
      isDefault: true,
    });

    const user = userEvent.setup();
    renderWithProviders(<ProductDetailContent productId="prod-1" />);

    await waitFor(() => {
      expect(screen.getByText("Kaos Nuvora")).toBeInTheDocument();
    });

    // Default variant archive button is disabled
    expect(
      screen.getByRole("button", { name: "Archive Black - M" }),
    ).toBeDisabled();

    // Non-default active variant can be promoted to default
    await user.click(
      screen.getByRole("button", { name: "Set Black - L as default" }),
    );

    await waitFor(() => {
      expect(inventoryApi.updateVariant).toHaveBeenCalledWith(
        "prod-1",
        "var-2",
        { isDefault: true },
      );
    });
  });

  it("displays 409 error when archiving variant with positive stock", async () => {
    vi.mocked(inventoryApi.getProduct).mockResolvedValue(twoVariantProduct);
    vi.mocked(inventoryApi.archiveVariant).mockRejectedValueOnce(
      new ApiClientError({
        status: 409,
        code: "CONFLICT",
        message:
          "Cannot archive a variant that still holds positive stock. Adjust or transfer stock first.",
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<ProductDetailContent productId="prod-1" />);

    await waitFor(() => {
      expect(screen.getByText("Kaos Nuvora")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: "Archive Black - L" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Archive Variant" }));

    await waitFor(() => {
      expect(
        screen.getAllByText(
          /Cannot archive a variant that still holds positive stock/i,
        ).length,
      ).toBeGreaterThan(0);
    });
  });

  it("edits a variant sending only changed fields and locks unsetting default", async () => {
    vi.mocked(inventoryApi.getProduct).mockResolvedValue(twoVariantProduct);
    vi.mocked(inventoryApi.updateVariant).mockResolvedValue({
      ...twoVariantProduct.variants[0],
      barcode: null,
    });

    const user = userEvent.setup();
    renderWithProviders(<ProductDetailContent productId="prod-1" />);

    await waitFor(() => {
      expect(screen.getByText("Kaos Nuvora")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Edit Black - M" }));
    expect(screen.getByLabelText(/Default variant/i)).toBeDisabled();

    const barcodeInput = screen.getByLabelText(/Barcode/i);
    await user.clear(barcodeInput);
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(inventoryApi.updateVariant).toHaveBeenCalledWith(
        "prod-1",
        "var-1",
        { barcode: null },
      );
    });
  });

  it("disables archiving the only active variant of a single-variant product", async () => {
    vi.mocked(inventoryApi.getProduct).mockResolvedValue({
      ...twoVariantProduct,
      variants: [twoVariantProduct.variants[0]],
    });

    renderWithProviders(<ProductDetailContent productId="prod-1" />);

    await waitFor(() => {
      expect(screen.getByText("Kaos Nuvora")).toBeInTheDocument();
    });

    expect(
      screen.getByRole("button", { name: "Archive Black - M" }),
    ).toBeDisabled();
  });
});
