"use client";

import { useParams } from "next/navigation";
import { ApiError } from "@/components/feedback/api-error";
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { CustomerDetailView } from "@/features/crm/components/customer-detail";
import { useCustomerDetail } from "@/features/crm/hooks/use-customer-detail";

function CustomerDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-64" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <TableSkeleton rows={4} />
          <TableSkeleton rows={3} />
        </div>
        <div className="space-y-6">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerDetailPage() {
  const params = useParams<{ customerId: string }>();
  const customerId = params?.customerId ?? "";

  const { data: customer, isLoading, isError, error, refetch } =
    useCustomerDetail(customerId);

  if (isLoading) {
    return <CustomerDetailSkeleton />;
  }

  if (isError || !customer) {
    return <ApiError error={error} onRetry={() => void refetch()} />;
  }

  return <CustomerDetailView customer={customer} />;
}
