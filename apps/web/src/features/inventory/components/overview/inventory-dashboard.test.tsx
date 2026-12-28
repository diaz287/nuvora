import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InventoryOverviewPage from "@/app/(app)/inventory/page";
import { inventoryApi } from "../../services/inventory-api";
import { InventoryKpiGrid } from "./inventory-kpi-grid";

vi.mock("../../services/inventory-api", () => ({
  inventoryApi: {
    getOverview: vi.fn(),
    getStockAlerts: vi.fn(),
    getRecentMovements: vi.fn(),
    getWarehouseSummary: vi.fn(),
    listWarehouses: vi.fn(),
  },
}));

function renderWithQueryClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

describe("Inventory Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders KPI loading skeleton and error retry state", () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <InventoryKpiGrid
        isLoading={true}
        isError={false}
        error={null}
        onRetry={onRetry}
      />,
    );
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    rerender(
      <InventoryKpiGrid
        isLoading={false}
        isError={true}
        error={new Error("Boom")}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
  });

  it("renders KPIs, org-level threshold explanation, stock alerts, warehouse summary, and recent movements", async () => {
    vi.mocked(inventoryApi.getOverview).mockResolvedValue({
      totalProducts: 4,
      totalVariants: 6,
      totalStock: "20.750",
      totalWarehouses: 2,
      lowStockCount: 1,
      outOfStockCount: 1,
    });
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [
        {
          id: "wh-1",
          organizationId: "org-1",
          name: "Alpha Main",
          code: "MAIN",
          address: null,
          description: null,
          status: "ACTIVE",
          createdAt: "2026-12-28T00:00:00.000Z",
          updatedAt: "2026-12-28T00:00:00.000Z",
          deletedAt: null,
        },
      ],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.getStockAlerts).mockResolvedValue({
      items: [
        {
          productId: "p-1",
          productName: "Kopi Arabika",
          baseUnit: "kg",
          variantId: "v-1",
          variantName: "500g",
          sku: "KOPI-500",
          minStock: "5.000",
          totalOnHand: "3.000",
          status: "LOW_STOCK",
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.getWarehouseSummary).mockResolvedValue({
      items: [
        {
          warehouseId: "wh-1",
          warehouseName: "Alpha Main",
          warehouseCode: "MAIN",
          status: "ACTIVE",
          variantCountWithStock: 2,
          trackedVariantCount: 2,
          zeroBalanceVariantCount: 0,
          totalOnHand: "13.250",
        },
      ],
      thresholdNote:
        "ProductVariant.minStock is an organization-level threshold; use /inventory/overview/stock-alerts for LOW_STOCK / OUT_OF_STOCK status.",
    });
    vi.mocked(inventoryApi.getRecentMovements).mockResolvedValue({
      items: [
        {
          id: "mov-1",
          type: "OUT",
          quantityDelta: "-2.000",
          balanceBefore: "5.000",
          balanceAfter: "3.000",
          referenceType: "MANUAL",
          referenceId: null,
          note: "Order",
          createdAt: "2026-12-28T03:00:00.000Z",
          createdBy: { id: "u-1", name: "Owner" },
          warehouse: { id: "wh-1", name: "Alpha Main", code: "MAIN" },
          variant: { id: "v-1", name: "500g", sku: "KOPI-500" },
          product: { id: "p-1", name: "Kopi Arabika", baseUnit: "kg" },
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    const user = userEvent.setup();
    renderWithQueryClient(<InventoryOverviewPage />);

    await waitFor(() => {
      expect(screen.getByText("20.750")).toBeInTheDocument();
    });
    expect(
      screen.getByText(/organization-level threshold/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText("KOPI-500").length).toBeGreaterThan(0);
    expect(screen.getAllByText("-2.000").length).toBeGreaterThan(0);
    expect(screen.getByText("13.250")).toBeInTheDocument();

    // Filter stock alerts by status
    await user.selectOptions(
      screen.getByLabelText("Filter alerts by status"),
      "OUT_OF_STOCK",
    );

    await waitFor(() => {
      expect(inventoryApi.getStockAlerts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: "OUT_OF_STOCK",
          page: 1,
        }),
      );
    });
  });

  it("renders empty states when organization has no alerts, warehouses, or movements", async () => {
    vi.mocked(inventoryApi.getOverview).mockResolvedValue({
      totalProducts: 0,
      totalVariants: 0,
      totalStock: "0.000",
      totalWarehouses: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    });
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
    });
    vi.mocked(inventoryApi.getStockAlerts).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
    vi.mocked(inventoryApi.getWarehouseSummary).mockResolvedValue({
      items: [],
      thresholdNote: "Org-level threshold note.",
    });
    vi.mocked(inventoryApi.getRecentMovements).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });

    renderWithQueryClient(<InventoryOverviewPage />);

    await waitFor(() => {
      expect(screen.getByText("All stock levels healthy")).toBeInTheDocument();
    });
    expect(screen.getByText("No active warehouses")).toBeInTheDocument();
    expect(screen.getByText("No stock movements yet")).toBeInTheDocument();
  });
});
