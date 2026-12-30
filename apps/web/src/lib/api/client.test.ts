import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  api,
  ApiClientError,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  setAuthFailureHandler,
} from "./client";
import { crmApi } from "@/features/crm/services/crm-api";
import { getDashboard } from "@/features/dashboard/services/dashboard-api";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("API Client & Regression Checks", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    clearAccessToken();
    setAuthFailureHandler(null);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends GET request without custom headers and attaches Bearer token when present", async () => {
    setAccessToken("tok-123");
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: true, message: "ok", data: { hello: "world" } }),
    );

    const res = await api.get<{
      success: boolean;
      data: { hello: string };
    }>("/test-endpoint");

    expect(res.data.hello).toBe("world");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/test-endpoint$/);
    expect(init?.method).toBe("GET");
    expect(init?.credentials).toBe("include");
    expect(init?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer tok-123",
    });
  });

  it("sends POST/PATCH/DELETE requests with custom headers without dropping Authorization", async () => {
    setAccessToken("tok-abc");
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ success: true, message: "ok", data: { ok: 1 } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, message: "ok", data: { ok: 2 } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, message: "ok", data: { ok: 3 } }),
      );

    await api.post(
      "/inventory/stock/in",
      { quantity: "1.000" },
      { headers: { "Idempotency-Key": "idem-post" } },
    );
    await api.patch(
      "/items/1",
      { name: "Updated" },
      { headers: { "X-Custom": "patch-val" } },
    );
    await api.delete("/items/1", { headers: { "X-Custom": "del-val" } });

    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer tok-abc",
      "Idempotency-Key": "idem-post",
    });
    expect(fetchMock.mock.calls[1][1]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer tok-abc",
      "X-Custom": "patch-val",
    });
    expect(fetchMock.mock.calls[2][1]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer tok-abc",
      "X-Custom": "del-val",
    });
  });

  it("refreshes access token on 401 and retries original request preserving custom headers", async () => {
    setAccessToken("expired-tok");
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          { success: false, message: "Expired", code: "AUTH_EXPIRED" },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "Refreshed",
          data: { accessToken: "fresh-tok" },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, message: "ok", data: { saved: true } }),
      );

    const res = await api.post<{ success: boolean; data: { saved: boolean } }>(
      "/inventory/stock/in",
      { quantity: "5.000" },
      { headers: { "Idempotency-Key": "idem-retry-1" } },
    );

    expect(res.data.saved).toBe(true);
    expect(getAccessToken()).toBe("fresh-tok");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/auth\/refresh$/);
    expect(fetchMock.mock.calls[2][1]?.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer fresh-tok",
      "Idempotency-Key": "idem-retry-1",
    });
  });

  it("clears token and invokes authFailureHandler when refresh fails", async () => {
    setAccessToken("expired-tok");
    const onAuthFailure = vi.fn();
    setAuthFailureHandler(onAuthFailure);

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          { success: false, message: "Unauthorized", code: "AUTH_REQUIRED" },
          401,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ success: false }, 401));

    await expect(api.get("/dashboard")).rejects.toBeInstanceOf(ApiClientError);
    expect(getAccessToken()).toBeNull();
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it("does not attempt refresh on /auth/login 401 responses", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          message: "Invalid credentials",
          code: "AUTH_INVALID",
        },
        401,
      ),
    );

    await expect(
      api.post("/auth/login", { email: "a@b.com", password: "wrong" }),
    ).rejects.toMatchObject({
      status: 401,
      code: "AUTH_INVALID",
      message: "Invalid credentials",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("normalizes backend 422 validation envelope and 500 server errors", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: false,
            message: "Validation failed",
            code: "VALIDATION_ERROR",
            errors: [{ field: "email", message: "Invalid email" }],
          },
          422,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: false, message: "Internal SQL error" }, 500),
      );

    await expect(api.post("/customers", {})).rejects.toMatchObject({
      status: 422,
      code: "VALIDATION_ERROR",
      errors: [{ field: "email", message: "Invalid email" }],
    });
    await expect(api.get("/customers")).rejects.toMatchObject({
      status: 500,
      code: "SERVER_ERROR",
      message: "We couldn't complete your request. Please try again.",
    });
  });

  it("keeps CRM API and Dashboard API compatible without custom headers", async () => {
    setAccessToken("valid-tok");
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "ok",
          data: {
            items: [],
            pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "created",
          data: { customer: { id: "c-1", name: "Budi" } },
          meta: {
            duplicateWarning: true,
            possibleDuplicates: [{ id: "c-0", name: "Budi" }],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          message: "ok",
          data: { summary: { customers: 1 } },
        }),
      );

    const list = await crmApi.listCustomers({ page: 1, limit: 20 });
    expect(list.items).toEqual([]);

    const created = await crmApi.createCustomer({
      name: "Budi",
      customerType: "INDIVIDUAL",
    });
    expect(created.customer.id).toBe("c-1");
    expect(created.duplicateMeta.duplicateWarning).toBe(true);
    expect(created.duplicateMeta.possibleDuplicates).toHaveLength(1);

    const dashboard = await getDashboard();
    expect(dashboard).toEqual({ summary: { customers: 1 } });

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/customers\?page=1&limit=20$/);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/customers$/);
    expect(fetchMock.mock.calls[2][0]).toMatch(/\/dashboard$/);
  });
});
