import {
  MOVEMENT_TYPE_LABELS,
  RECONCILIATION_STATUS_LABELS,
  STOCK_STATUS_LABELS,
  TRANSFER_STATUS_LABELS,
  type ProductStatus,
  type ReconciliationStatus,
  type StockMovementType,
  type StockStatus,
  type StockTransferStatus,
  type WarehouseStatus,
} from "../types/inventory.types";

const STOCK_STATUS_STYLES: Record<StockStatus, string> = {
  IN_STOCK: "border-emerald-200 bg-emerald-50 text-emerald-700",
  LOW_STOCK: "border-amber-200 bg-amber-50 text-amber-700",
  OUT_OF_STOCK: "border-red-200 bg-red-50 text-red-700",
};

const TRANSFER_STATUS_STYLES: Record<StockTransferStatus, string> = {
  DRAFT: "border-gray-200 bg-gray-100 text-gray-700",
  COMPLETED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  CANCELLED: "border-red-200 bg-red-50 text-red-700",
};

const RECONCILIATION_STATUS_STYLES: Record<ReconciliationStatus, string> = {
  MATCH: "border-emerald-200 bg-emerald-50 text-emerald-700",
  MISMATCH: "border-red-200 bg-red-50 text-red-700",
};

const MOVEMENT_TYPE_STYLES: Record<StockMovementType, string> = {
  OPENING: "border-indigo-200 bg-indigo-50 text-indigo-700",
  IN: "border-emerald-200 bg-emerald-50 text-emerald-700",
  OUT: "border-red-200 bg-red-50 text-red-700",
  ADJUSTMENT_IN: "border-teal-200 bg-teal-50 text-teal-700",
  ADJUSTMENT_OUT: "border-orange-200 bg-orange-50 text-orange-700",
  TRANSFER_IN: "border-sky-200 bg-sky-50 text-sky-700",
  TRANSFER_OUT: "border-amber-200 bg-amber-50 text-amber-700",
  SALE: "border-rose-200 bg-rose-50 text-rose-700",
  SALE_RETURN: "border-cyan-200 bg-cyan-50 text-cyan-700",
};

export function StockStatusBadge({ status }: { status: StockStatus }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${STOCK_STATUS_STYLES[status]}`}
    >
      {STOCK_STATUS_LABELS[status]}
    </span>
  );
}

export function TransferStatusBadge({
  status,
}: {
  status: StockTransferStatus;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TRANSFER_STATUS_STYLES[status]}`}
    >
      {TRANSFER_STATUS_LABELS[status]}
    </span>
  );
}

export function ReconciliationStatusBadge({
  status,
}: {
  status: ReconciliationStatus;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${RECONCILIATION_STATUS_STYLES[status]}`}
    >
      {RECONCILIATION_STATUS_LABELS[status]}
    </span>
  );
}

export function MovementTypeBadge({ type }: { type: StockMovementType }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${MOVEMENT_TYPE_STYLES[type]}`}
    >
      {MOVEMENT_TYPE_LABELS[type]}
    </span>
  );
}

export function ProductStatusBadge({
  status,
  archived = false,
}: {
  status: ProductStatus;
  archived?: boolean;
}) {
  const isArchived = archived || status === "ARCHIVED";
  const styles = isArchived
    ? "border-gray-200 bg-gray-100 text-gray-600"
    : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {isArchived ? "Archived" : "Active"}
    </span>
  );
}

export function CategoryStatusBadge({ archived }: { archived: boolean }) {
  const styles = archived
    ? "border-gray-200 bg-gray-100 text-gray-600"
    : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {archived ? "Archived" : "Active"}
    </span>
  );
}

export function WarehouseStatusBadge({
  status,
  archived = false,
}: {
  status: WarehouseStatus;
  archived?: boolean;
}) {
  if (archived) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
        Archived
      </span>
    );
  }

  const isActive = status === "ACTIVE";
  const styles = isActive
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}
