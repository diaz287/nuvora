import {
  CUSTOMER_STATUS_LABELS,
  type CustomerStatus,
} from "../types/customer.types";

const STATUS_STYLES: Record<CustomerStatus, string> = {
  LEAD: "bg-sky-50 text-sky-700 border-sky-200",
  PROSPECT: "bg-amber-50 text-amber-700 border-amber-200",
  CUSTOMER: "bg-emerald-50 text-emerald-700 border-emerald-200",
  INACTIVE: "bg-gray-100 text-gray-600 border-gray-200",
};

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {CUSTOMER_STATUS_LABELS[status]}
    </span>
  );
}
