import { describe, expect, it, vi, beforeEach } from "vitest";
import { inventoryApi } from "./inventory-api";
import { api } from "@/lib/api/client";

vi.mock("@/lib/api/client", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe("inventoryApi", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forwards Idempotency-Key header on stock mutation endpoints", async () => {
    vi.mocked(api.post).mockResolvedValue({
      success: true,
      message: "ok",
      data: {
        movement: { id: "m-1" },
        balance: { id: "b-1", onHand: "10.000" },
      },
      meta: { replayed: true },
    });

    const res = await inventoryApi.recordStockIn(
      {
        warehouseId: "00000000-0000-4000-8000-000000000001",
        variantId: "00000000-0000-4000-8000-000000000002",
        quantity: "10.500",
      },
      "idem-key-123",
    );

    expect(api.post).toHaveBeenCalledWith(
      "/inventory/stock/in",
      {
        warehouseId: "00000000-0000-4000-8000-000000000001",
        variantId: "00000000-0000-4000-8000-000000000002",
        quantity: "10.500",
      },
      { headers: { "Idempotency-Key": "idem-key-123" } },
    );
    expect(res.replayed).toBe(true);
  });

  it("forwards Idempotency-Key header on transfer completion", async () => {
    vi.mocked(api.post).mockResolvedValue({
      success: true,
      message: "ok",
      data: {
        transfer: { id: "t-1" },
        movements: [],
        balances: [],
      },
      meta: { replayed: false },
    });

    await inventoryApi.completeTransfer("trf-1", "trf-idem-1");

    expect(api.post).toHaveBeenCalledWith(
      "/inventory/transfers/trf-1/complete",
      undefined,
      { headers: { "Idempotency-Key": "trf-idem-1" } },
    );
  });

  it("extracts thresholdNote from warehouse summary meta", async () => {
    vi.mocked(api.get).mockResolvedValue({
      success: true,
      message: "ok",
      data: { items: [] },
      meta: { thresholdNote: "Org-level minStock threshold" },
    });

    const summary = await inventoryApi.getWarehouseSummary();
    expect(summary.thresholdNote).toBe("Org-level minStock threshold");
  });

  it("builds filtered query string for stock alerts", async () => {
    vi.mocked(api.get).mockResolvedValue({
      success: true,
      message: "ok",
      data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 0 } },
    });

    await inventoryApi.getStockAlerts({
      status: "LOW_STOCK",
      warehouseId: "wh-1",
      search: "kopi",
      page: 2,
      limit: 10,
    });

    expect(api.get).toHaveBeenCalledWith(
      "/inventory/overview/stock-alerts?status=LOW_STOCK&warehouseId=wh-1&search=kopi&page=2&limit=10",
    );
  });
});
