"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ApiError } from "@/components/feedback/api-error";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerForm } from "@/features/crm/components/customer-form";
import {
  useCustomerDetail,
  useUpdateCustomer,
} from "@/features/crm/hooks/use-customer-detail";
import type { CustomerFormValues } from "@/features/crm/schemas/customer-schema";

export default function EditCustomerPage() {
  const params = useParams<{ customerId: string }>();
  const customerId = params?.customerId ?? "";

  const { data: customer, isLoading, isError, error, refetch } =
    useCustomerDetail(customerId);
  const updateCustomer = useUpdateCustomer(customerId);

  if (isLoading) {
    return (
      <div className="max-w-3xl space-y-6" aria-busy="true">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  if (isError || !customer) {
    return <ApiError error={error} onRetry={() => void refetch()} />;
  }

  const handleSubmit = async (values: CustomerFormValues) => {
    return updateCustomer.mutateAsync({
      customerType: values.customerType,
      name: values.name,
      companyName:
        values.customerType === "BUSINESS" ? values.companyName || null : null,
      email: values.email || null,
      phone: values.phone || null,
      address: values.address || null,
      city: values.city || null,
      country: values.country,
      source: values.source || null,
      sourceDetail: values.sourceDetail || null,
      status: values.status,
      tagIds: values.tagIds,
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href={`/crm/customers/${customer.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Customer
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Edit Customer</h1>
        <p className="text-sm text-gray-500">
          Update profile details for {customer.name}.
        </p>
      </div>

      <CustomerForm
        mode="edit"
        initialData={customer}
        isSubmitting={updateCustomer.isPending}
        onSubmitPayload={handleSubmit}
        cancelHref={`/crm/customers/${customer.id}`}
      />
    </div>
  );
}
