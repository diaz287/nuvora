"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/components/feedback/api-error";
import { CrmHeader } from "@/features/crm/components/crm-header";
import { CrmOverviewCards } from "@/features/crm/components/crm-overview";
import { CustomerFilters } from "@/features/crm/components/customer-filters";
import { CustomerTable } from "@/features/crm/components/customer-table";
import {
  useCrmOverview,
  useCustomers,
  useTags,
} from "@/features/crm/hooks/use-customers";
import type { CustomerQueryParams } from "@/features/crm/types/customer.types";

const DEFAULT_PARAMS: CustomerQueryParams = {
  page: 1,
  limit: 20,
  sort: "createdAt",
  order: "desc",
};

export default function CrmPage() {
  const [searchInput, setSearchInput] = useState("");
  const [params, setParams] = useState<CustomerQueryParams>(DEFAULT_PARAMS);

  useEffect(() => {
    const timer = setTimeout(() => {
      setParams((prev) => {
        const nextSearch = searchInput.trim() || undefined;
        if (prev.search === nextSearch) return prev;
        return { ...prev, search: nextSearch, page: 1 };
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const overviewQuery = useCrmOverview();
  const customersQuery = useCustomers(params);
  const tagsQuery = useTags();

  const handleParamsChange = (patch: Partial<CustomerQueryParams>) => {
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setParams(DEFAULT_PARAMS);
  };

  const isFiltered = Boolean(
    params.search || params.status || params.type || params.source || params.tag,
  );

  return (
    <div className="space-y-6">
      <CrmHeader />

      <CrmOverviewCards
        overview={overviewQuery.data}
        isLoading={overviewQuery.isLoading}
      />

      <CustomerFilters
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        params={params}
        onParamsChange={handleParamsChange}
        onReset={handleResetFilters}
        tags={tagsQuery.data ?? []}
      />

      {customersQuery.isError ? (
        <ApiError
          error={customersQuery.error}
          onRetry={() => void customersQuery.refetch()}
        />
      ) : (
        <CustomerTable
          customers={customersQuery.data?.items ?? []}
          pagination={customersQuery.data?.pagination}
          isLoading={customersQuery.isLoading}
          isFiltered={isFiltered}
          onResetFilters={handleResetFilters}
          onPageChange={(page) => handleParamsChange({ page })}
        />
      )}
    </div>
  );
}
