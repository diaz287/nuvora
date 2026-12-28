import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  MovementTypeBadge,
  ReconciliationStatusBadge,
  StockStatusBadge,
  TransferStatusBadge,
} from "./inventory-badges";

describe("inventory status badges", () => {
  it("renders consistent labels for stock, transfer, reconciliation, and movement badges", () => {
    render(
      <div>
        <StockStatusBadge status="IN_STOCK" />
        <StockStatusBadge status="LOW_STOCK" />
        <StockStatusBadge status="OUT_OF_STOCK" />
        <TransferStatusBadge status="DRAFT" />
        <TransferStatusBadge status="COMPLETED" />
        <TransferStatusBadge status="CANCELLED" />
        <ReconciliationStatusBadge status="MATCH" />
        <ReconciliationStatusBadge status="MISMATCH" />
        <MovementTypeBadge type="TRANSFER_OUT" />
        <MovementTypeBadge type="ADJUSTMENT_IN" />
      </div>,
    );

    expect(screen.getByText("In Stock")).toBeInTheDocument();
    expect(screen.getByText("Low Stock")).toBeInTheDocument();
    expect(screen.getByText("Out of Stock")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Match")).toBeInTheDocument();
    expect(screen.getByText("Mismatch")).toBeInTheDocument();
    expect(screen.getByText("Transfer Out")).toBeInTheDocument();
    expect(screen.getByText("Adjustment In")).toBeInTheDocument();
  });
});
