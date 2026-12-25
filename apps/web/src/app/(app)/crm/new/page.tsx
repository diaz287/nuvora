"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CustomerForm } from "@/features/crm/components/customer-form";
import { useCreateCustomer } from "@/features/crm/hooks/use-customers";
import type { CustomerFormValues } from "@/features/crm/schemas/customer-schema";

export default function NewCustomerPage() {
  const createCustomer = useCreateCustomer();

  const handleSubmit = async (values: CustomerFormValues) => {
    return createCustomer.mutateAsync({
      customerType: values.customerType,
      name: values.name,
      companyName:
        values.customerType === "BUSINESS"
          ? values.companyName || undefined
          : undefined,
      email: values.email || undefined,
      phone: values.phone || undefined,
      address: values.address || undefined,
      city: values.city || undefined,
      country: values.country,
      source: values.source || undefined,
      sourceDetail: values.sourceDetail || undefined,
      status: values.status,
      tagIds: values.tagIds,
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/crm"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 transition-colors hover:text-gray-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to CRM
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Add New Customer</h1>
        <p className="text-sm text-gray-500">
          Record customer profile details, source, and tags.
        </p>
      </div>

      <CustomerForm
        mode="create"
        isSubmitting={createCustomer.isPending}
        onSubmitPayload={handleSubmit}
        cancelHref="/crm"
      />
    </div>
  );
}
