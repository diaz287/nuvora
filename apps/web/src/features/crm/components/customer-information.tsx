import {
  CUSTOMER_SOURCE_LABELS,
  CUSTOMER_TYPE_LABELS,
  type CustomerDetail,
} from "../types/customer.types";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CustomerInformation({
  customer,
}: {
  customer: CustomerDetail;
}) {
  const fields = [
    {
      label: "Customer Type",
      value: CUSTOMER_TYPE_LABELS[customer.customerType],
    },
    { label: "Company", value: customer.companyName || "—" },
    { label: "Email", value: customer.email || "—" },
    { label: "Phone", value: customer.phone || "—" },
    {
      label: "Source",
      value: customer.source
        ? `${CUSTOMER_SOURCE_LABELS[customer.source]}${
            customer.sourceDetail ? ` (${customer.sourceDetail})` : ""
          }`
        : "—",
    },
    { label: "Assignee", value: customer.assignedTo?.name || "Unassigned" },
    {
      label: "Location",
      value:
        [customer.city, customer.country].filter(Boolean).join(", ") || "—",
    },
    { label: "Address", value: customer.address || "—" },
    { label: "Created", value: formatDateTime(customer.createdAt) },
    { label: "Last Updated", value: formatDateTime(customer.updatedAt) },
  ];

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-4 text-base font-semibold text-gray-900">
        Customer Information
      </h2>

      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label}>
            <dt className="text-xs font-medium uppercase tracking-wider text-gray-500">
              {field.label}
            </dt>
            <dd className="mt-1 text-sm text-gray-900 break-words">
              {field.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
