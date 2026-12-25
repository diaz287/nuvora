"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";
import { useArchiveCustomer } from "../hooks/use-customers";
import {
  CUSTOMER_SOURCE_LABELS,
  CUSTOMER_TYPE_LABELS,
  type Customer,
  type PaginationMeta,
} from "../types/customer.types";
import { CustomerStatusBadge } from "./customer-status-badge";

interface CustomerTableProps {
  customers: Customer[];
  pagination?: PaginationMeta;
  isLoading: boolean;
  isFiltered: boolean;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function CustomerTable({
  customers,
  pagination,
  isLoading,
  isFiltered,
  onResetFilters,
  onPageChange,
}: CustomerTableProps) {
  const router = useRouter();
  const { toast } = useToast();
  const archiveCustomer = useArchiveCustomer();
  const [target, setTarget] = useState<Customer | null>(null);

  if (isLoading) {
    return <TableSkeleton rows={6} />;
  }

  if (customers.length === 0) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <EmptyState
          icon={Users}
          title={isFiltered ? "No matching customers" : "No customers yet"}
          description={
            isFiltered
              ? "Try adjusting your search or filter criteria."
              : "Add your first customer to start building your customer database."
          }
          action={
            isFiltered
              ? { label: "Clear Filters", onClick: onResetFilters }
              : {
                  label: "Add Customer",
                  onClick: () => router.push("/crm/new"),
                }
          }
        />
      </div>
    );
  }

  const handleConfirmArchive = () => {
    if (!target) return;

    archiveCustomer.mutate(target.id, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: "Customer archived",
          description: `${target.name} has been moved out of the active list.`,
        });
        setTarget(null);
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to archive customer",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Customer
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Contact
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Type
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Status
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Source
                </th>
                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Created
                </th>
                <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {customers.map((customer) => (
                <tr
                  key={customer.id}
                  className="transition-colors duration-[var(--motion-fast)] hover:bg-gray-50"
                >
                  <td className="px-5 py-4">
                    <Link
                      href={`/crm/customers/${customer.id}`}
                      className="font-medium text-gray-900 hover:underline"
                    >
                      {customer.name}
                    </Link>
                    {customer.companyName && (
                      <p className="text-xs text-gray-500">
                        {customer.companyName}
                      </p>
                    )}
                    {customer.customerTags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {customer.customerTags.map((rel) => (
                          <span
                            key={rel.tagId}
                            className="inline-flex items-center rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[11px] font-medium text-gray-600"
                          >
                            {rel.tag.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-gray-600">
                    <p>{customer.email || "—"}</p>
                    <p className="text-xs text-gray-500">
                      {customer.phone || "—"}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-gray-600">
                    {CUSTOMER_TYPE_LABELS[customer.customerType]}
                  </td>
                  <td className="px-5 py-4">
                    <CustomerStatusBadge status={customer.status} />
                  </td>
                  <td className="px-5 py-4 text-gray-600">
                    {customer.source
                      ? CUSTOMER_SOURCE_LABELS[customer.source]
                      : "—"}
                  </td>
                  <td className="px-5 py-4 text-gray-500 whitespace-nowrap">
                    {formatDate(customer.createdAt)}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/crm/customers/${customer.id}`}
                        aria-label={`View ${customer.name}`}
                        className="rounded-md p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/crm/customers/${customer.id}/edit`}
                        aria-label={`Edit ${customer.name}`}
                        className="rounded-md p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        aria-label={`Archive ${customer.name}`}
                        onClick={() => setTarget(customer)}
                        className="rounded-md p-1.5 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {customers.map((customer) => (
          <div
            key={customer.id}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link
                  href={`/crm/customers/${customer.id}`}
                  className="block truncate font-semibold text-gray-900 hover:underline"
                >
                  {customer.name}
                </Link>
                {customer.companyName && (
                  <p className="truncate text-xs text-gray-500">
                    {customer.companyName}
                  </p>
                )}
              </div>
              <CustomerStatusBadge status={customer.status} />
            </div>

            <div className="mt-3 space-y-1 text-xs text-gray-600">
              {customer.email && <p>{customer.email}</p>}
              {customer.phone && <p>{customer.phone}</p>}
              <p className="text-gray-400">
                {CUSTOMER_TYPE_LABELS[customer.customerType]}
                {customer.source
                  ? ` · ${CUSTOMER_SOURCE_LABELS[customer.source]}`
                  : ""}
                {` · ${formatDate(customer.createdAt)}`}
              </p>
            </div>

            {customer.customerTags.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1">
                {customer.customerTags.map((rel) => (
                  <span
                    key={rel.tagId}
                    className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[11px] text-gray-600"
                  >
                    {rel.tag.name}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center justify-end gap-2 border-t border-gray-100 pt-3">
              <Link
                href={`/crm/customers/${customer.id}`}
                className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                View
              </Link>
              <Link
                href={`/crm/customers/${customer.id}/edit`}
                className="rounded-md border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Edit
              </Link>
              <button
                type="button"
                onClick={() => setTarget(customer)}
                className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                Archive
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-600 shadow-sm sm:flex-row">
          <p>
            Showing page <span className="font-medium">{pagination.page}</span>{" "}
            of <span className="font-medium">{pagination.totalPages}</span> (
            {pagination.total} total)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={target !== null}
        title="Archive customer?"
        description={
          target
            ? `${target.name} will be removed from the active customer list. Historical activities remain preserved.`
            : undefined
        }
        confirmLabel="Archive"
        cancelLabel="Cancel"
        destructive
        isPending={archiveCustomer.isPending}
        onConfirm={handleConfirmArchive}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
