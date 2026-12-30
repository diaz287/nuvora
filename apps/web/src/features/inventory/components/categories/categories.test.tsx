import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast";
import { ApiClientError } from "@/lib/api/errors";
import { inventoryKeys } from "../../hooks/inventory-keys";
import { inventoryApi } from "../../services/inventory-api";
import type { Category } from "../../types/inventory.types";
import { CategoriesPageContent } from "./categories-page-content";

vi.mock("../../services/inventory-api", () => ({
  inventoryApi: {
    listCategories: vi.fn(),
    getCategory: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    archiveCategory: vi.fn(),
  },
}));

const sampleCategory: Category = {
  id: "cat-1",
  organizationId: "org-1",
  name: "Beverages",
  description: "Drinks and coffee",
  createdAt: "2026-12-28T00:00:00.000Z",
  updatedAt: "2026-12-28T00:00:00.000Z",
  deletedAt: null,
  _count: { products: 4 },
};

const archivedCategory: Category = {
  id: "cat-2",
  organizationId: "org-1",
  name: "Old Seasonal",
  description: null,
  createdAt: "2026-12-20T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
  deletedAt: "2026-12-22T00:00:00.000Z",
  _count: { products: 0 },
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

describe("CategoriesPageContent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("renders loading skeleton and error retry state", async () => {
    vi.mocked(inventoryApi.listCategories).mockRejectedValueOnce(
      new ApiClientError({
        status: 500,
        code: "SERVER_ERROR",
        message: "Server error",
      }),
    );

    renderWithProviders(<CategoriesPageContent />);
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Try Again" }),
      ).toBeInTheDocument();
    });
  });

  it("renders empty state when no categories exist", async () => {
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    renderWithProviders(<CategoriesPageContent />);
    await waitFor(() => {
      expect(screen.getByText("No categories yet")).toBeInTheDocument();
    });
  });

  it("validates form input and displays backend duplicate conflict error", async () => {
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [sampleCategory],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(inventoryApi.createCategory).mockRejectedValueOnce(
      new ApiClientError({
        status: 409,
        code: "CONFLICT",
        message: 'Category "Beverages" already exists',
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<CategoriesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Beverages").length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole("button", { name: /New Category/i }));
    await user.click(screen.getByRole("button", { name: "Create Category" }));

    expect(
      await screen.findByText("Category name must be at least 2 characters"),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Category Name/i), "Beverages");
    await user.click(screen.getByRole("button", { name: "Create Category" }));

    expect(
      await screen.findByText('Category "Beverages" already exists'),
    ).toBeInTheDocument();
  });

  it("creates, edits, and archives categories while invalidating category queries", async () => {
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [sampleCategory, archivedCategory],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    vi.mocked(inventoryApi.createCategory).mockResolvedValue({
      ...sampleCategory,
      id: "cat-new",
      name: "Snacks",
    });
    vi.mocked(inventoryApi.updateCategory).mockResolvedValue({
      ...sampleCategory,
      name: "Hot Beverages",
    });
    vi.mocked(inventoryApi.archiveCategory).mockResolvedValue({
      archived: true,
      id: "cat-1",
    });

    const user = userEvent.setup();
    const { invalidateSpy } = renderWithProviders(<CategoriesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Beverages").length).toBeGreaterThan(0);
    });

    // Create
    await user.click(screen.getByRole("button", { name: /New Category/i }));
    await user.type(screen.getByLabelText(/Category Name/i), "Snacks");
    await user.type(screen.getByLabelText(/Description/i), "Packaged snacks");
    await user.click(screen.getByRole("button", { name: "Create Category" }));

    await waitFor(() => {
      expect(inventoryApi.createCategory).toHaveBeenCalledWith({
        name: "Snacks",
        description: "Packaged snacks",
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.categories(),
    });

    // Edit
    await user.click(screen.getByRole("button", { name: "Edit Beverages" }));
    const nameInput = screen.getByLabelText(/Category Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Hot Beverages");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(inventoryApi.updateCategory).toHaveBeenCalledWith("cat-1", {
        name: "Hot Beverages",
        description: "Drinks and coffee",
      });
    });

    // Archive via confirmation dialog
    await user.click(screen.getByRole("button", { name: "Archive Beverages" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Archive Category" }));

    await waitFor(() => {
      expect(inventoryApi.archiveCategory).toHaveBeenCalledWith("cat-1");
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: inventoryKeys.categories(),
    });
  }, 15000);

  it("supports server-side pagination and include archived filter", async () => {
    vi.mocked(inventoryApi.listCategories).mockResolvedValue({
      items: [sampleCategory],
      pagination: { page: 1, limit: 20, total: 25, totalPages: 2 },
    });

    const user = userEvent.setup();
    renderWithProviders(<CategoriesPageContent />);

    await waitFor(() => {
      expect(screen.getAllByText("Beverages").length).toBeGreaterThan(0);
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => {
      expect(inventoryApi.listCategories).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      );
    });

    await user.click(screen.getByLabelText(/Include archived/i));
    await waitFor(() => {
      expect(inventoryApi.listCategories).toHaveBeenLastCalledWith(
        expect.objectContaining({ includeArchived: true, page: 1 }),
      );
    });
  });
});
