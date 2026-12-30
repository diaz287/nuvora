import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/errors";
import { inventoryKeys } from "../../hooks/inventory-keys";
import { inventoryApi } from "../../services/inventory-api";
import type { Warehouse } from "../../types/inventory.types";
import { normalizeWarehouseCode } from "../../utils/normalize-warehouse-code";
import { WarehousesPageContent } from "./warehouses-page-content";

vi.mock("../../services/inventory-api", () => ({
  inventoryApi: {
    listWarehouses: vi.fn(),
    getWarehouse: vi.fn(),
    createWarehouse: vi.fn(),
    updateWarehouse: vi.fn(),
    deactivateWarehouse: vi.fn(),
  },
}));

const activeWarehouse: Warehouse = {
  id: "wh-1",
  organizationId: "org-1",
  name: "Main Warehouse",
  code: "MAIN",
  address: "Jl. Sudirman No. 1",
  description: "Primary hub",
  status: "ACTIVE",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  deletedAt: null,
};

const inactiveWarehouse: Warehouse = {
  id: "wh-2",
  organizationId: "org-1",
  name: "Overflow Depot",
  code: "OVF",
  address: null,
  description: null,
  status: "INACTIVE",
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
  deletedAt: null,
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

describe("normalizeWarehouseCode", () => {
  it("trims, uppercases, and returns null when blank", () => {
    expect(normalizeWarehouseCode("  main-01  ")).toBe("MAIN-01");
    expect(normalizeWarehouseCode("   ")).toBeNull();
    expect(normalizeWarehouseCode(undefined)).toBeNull();
    expect(normalizeWarehouseCode(null)).toBeNull();
  });
});

describe("WarehousesPageContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders loading skeleton, error retry, and empty state", async () => {
    vi.mocked(inventoryApi.listWarehouses)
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
    renderWithProviders(<WarehousesPageContent />);
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    const retryBtn = await screen.findByRole("button", { name: "Try Again" });
    await user.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText("No warehouses yet")).toBeInTheDocument();
    });
  });

  it("validates form, normalizes warehouse code on create, and invalidates dashboard queries", async () => {
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [activeWarehouse],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.createWarehouse).mockResolvedValue({
      ...activeWarehouse,
      id: "wh-new",
      name: "Bandung Hub",
      code: "BDG-01",
    });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithProviders(<WarehousesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Main Warehouse").length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole("button", { name: /New Warehouse/i }));
    await user.click(screen.getByRole("button", { name: "Create Warehouse" }));

    expect(
      await screen.findByText("Warehouse name must be at least 2 characters"),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Warehouse Name/i), "Bandung Hub");
    await user.type(screen.getByLabelText(/^Code$/i), "  bdg-01 ");
    expect(screen.getByText("Saved as: BDG-01")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create Warehouse" }));

    await waitFor(() => {
      expect(inventoryApi.createWarehouse).toHaveBeenCalledWith({
        name: "Bandung Hub",
        code: "BDG-01",
        status: "ACTIVE",
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.warehouses(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.overview(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.warehouseSummary(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.alertsAll(),
    });
  });

  it("edits a warehouse and sends null when optional code is cleared", async () => {
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [activeWarehouse],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.updateWarehouse).mockResolvedValue({
      ...activeWarehouse,
      name: "Central Hub",
      code: null,
    });

    const user = userEvent.setup();
    renderWithProviders(<WarehousesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Main Warehouse").length).toBeGreaterThan(0);
    });

    await user.click(
      screen.getByRole("button", { name: "Edit Main Warehouse" }),
    );
    const nameInput = screen.getByLabelText(/Warehouse Name/i);
    const codeInput = screen.getByLabelText(/^Code$/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Central Hub");
    await user.clear(codeInput);
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(inventoryApi.updateWarehouse).toHaveBeenCalledWith("wh-1", {
        name: "Central Hub",
        code: null,
        address: "Jl. Sudirman No. 1",
        description: "Primary hub",
        status: "ACTIVE",
      });
    });
  }, 15000);

  it("displays explicit server explanation when deactivation is rejected due to positive stock", async () => {
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [activeWarehouse],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.deactivateWarehouse).mockRejectedValueOnce(
      new ApiClientError({
        status: 409,
        code: "CONFLICT",
        message:
          "Cannot deactivate a warehouse that still holds positive stock. Transfer or adjust stock first.",
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<WarehousesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Main Warehouse").length).toBeGreaterThan(0);
    });

    await user.click(
      screen.getByRole("button", { name: "Deactivate Main Warehouse" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Deactivate Warehouse" }),
    );

    await waitFor(() => {
      expect(
        screen.getAllByText(
          /Cannot deactivate a warehouse that still holds positive stock/i,
        ).length,
      ).toBeGreaterThan(0);
    });
  });

  it("activates an inactive warehouse and invalidates warehouse and overview queries", async () => {
    vi.mocked(inventoryApi.listWarehouses).mockResolvedValue({
      items: [inactiveWarehouse],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.updateWarehouse).mockResolvedValue({
      ...inactiveWarehouse,
      status: "ACTIVE",
    });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithProviders(<WarehousesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Overflow Depot").length).toBeGreaterThan(0);
    });

    await user.click(
      screen.getByRole("button", { name: "Activate Overflow Depot" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Activate Warehouse" }),
    );

    await waitFor(() => {
      expect(inventoryApi.updateWarehouse).toHaveBeenCalledWith("wh-2", {
        status: "ACTIVE",
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.overview(),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.warehouseSummary(),
    });
  });
});
