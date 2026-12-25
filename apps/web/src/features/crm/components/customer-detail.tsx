"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, ArrowLeft, Pencil } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadingButton } from "@/components/ui/loading-button";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useOrganization } from "@/features/organization/hooks/useOrganization";
import { useArchiveCustomer } from "../hooks/use-customers";
import { useUpdateCustomerStatus } from "../hooks/use-customer-detail";
import {
  CUSTOMER_STATUS_LABELS,
  type CustomerDetail,
  type CustomerStatus,
} from "../types/customer.types";
import { CustomerStatusBadge } from "./customer-status-badge";
import { CustomerInformation } from "./customer-information";
import { CustomerTags } from "./customer-tags";
import { CustomerNotes } from "./customer-notes";
import { CustomerTimeline } from "./customer-timeline";

export function CustomerDetailView({
  customer,
}: {
  customer: CustomerDetail;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { data: user } = useAuth();
  const { data: orgResponse } = useOrganization();
  const updateStatus = useUpdateCustomerStatus(customer.id);
  const archiveCustomer = useArchiveCustomer();
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);

  const handleStatusChange = (nextStatus: CustomerStatus) => {
    if (nextStatus === customer.status) return;

    updateStatus.mutate(nextStatus, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: `Status updated to ${CUSTOMER_STATUS_LABELS[nextStatus]}`,
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to update status",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  const handleConfirmArchive = () => {
    archiveCustomer.mutate(customer.id, {
      onSuccess: () => {
        setIsArchiveOpen(false);
        toast({
          variant: "success",
          title: "Customer archived",
        });
        router.push("/crm");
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
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Link
            href="/crm"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to CRM
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">
              {customer.name}
            </h1>
            <CustomerStatusBadge status={customer.status} />
          </div>

          {customer.companyName && (
            <p className="text-sm text-gray-500">{customer.companyName}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={customer.status}
            disabled={updateStatus.isPending}
            onChange={(e) =>
              handleStatusChange(e.target.value as CustomerStatus)
            }
            aria-label="Update customer status"
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 disabled:opacity-60"
          >
            {(Object.keys(CUSTOMER_STATUS_LABELS) as CustomerStatus[]).map(
              (status) => (
                <option key={status} value={status}>
                  {CUSTOMER_STATUS_LABELS[status]}
                </option>
              ),
            )}
          </select>

          <Link
            href={`/crm/customers/${customer.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </Link>

          <LoadingButton
            type="button"
            variant="secondary"
            className="border-red-200 text-red-600 hover:bg-red-50"
            onClick={() => setIsArchiveOpen(true)}
          >
            <Archive className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
            Archive
          </LoadingButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <CustomerInformation customer={customer} />
          <CustomerNotes
            customerId={customer.id}
            notes={customer.notes}
            currentUserId={user?.id}
            userRole={orgResponse?.membership.role}
          />
        </div>

        <div className="space-y-6">
          <CustomerTags tags={customer.customerTags} />
          <CustomerTimeline activities={customer.activities} />
        </div>
      </div>

      <ConfirmDialog
        open={isArchiveOpen}
        title="Archive customer?"
        description={`${customer.name} will be removed from your active customer list. Historical records and timeline remain preserved.`}
        confirmLabel="Archive"
        cancelLabel="Cancel"
        destructive
        isPending={archiveCustomer.isPending}
        onConfirm={handleConfirmArchive}
        onCancel={() => setIsArchiveOpen(false)}
      />
    </div>
  );
}
