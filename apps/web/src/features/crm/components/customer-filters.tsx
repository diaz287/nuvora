"use client";

import { Search, X } from "lucide-react";
import {
  CUSTOMER_SOURCE_LABELS,
  CUSTOMER_STATUS_LABELS,
  CUSTOMER_TYPE_LABELS,
  type CustomerQueryParams,
  type CustomerSource,
  type CustomerStatus,
  type CustomerType,
  type Tag,
} from "../types/customer.types";

interface CustomerFiltersProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  params: CustomerQueryParams;
  onParamsChange: (patch: Partial<CustomerQueryParams>) => void;
  onReset: () => void;
  tags: Tag[];
}

export function CustomerFilters({
  searchInput,
  onSearchChange,
  params,
  onParamsChange,
  onReset,
  tags,
}: CustomerFiltersProps) {
  const hasFilters = Boolean(
    searchInput.trim() ||
      params.status ||
      params.type ||
      params.source ||
      params.tag,
  );

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, email, phone, company..."
            aria-label="Search customers"
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
          />
        </div>

        <select
          value={params.status ?? ""}
          onChange={(e) =>
            onParamsChange({
              status: e.target.value as CustomerStatus | "",
              page: 1,
            })
          }
          aria-label="Filter by status"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
        >
          <option value="">All Status</option>
          {(Object.keys(CUSTOMER_STATUS_LABELS) as CustomerStatus[]).map(
            (status) => (
              <option key={status} value={status}>
                {CUSTOMER_STATUS_LABELS[status]}
              </option>
            ),
          )}
        </select>

        <select
          value={params.type ?? ""}
          onChange={(e) =>
            onParamsChange({
              type: e.target.value as CustomerType | "",
              page: 1,
            })
          }
          aria-label="Filter by type"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
        >
          <option value="">All Types</option>
          {(Object.keys(CUSTOMER_TYPE_LABELS) as CustomerType[]).map((type) => (
            <option key={type} value={type}>
              {CUSTOMER_TYPE_LABELS[type]}
            </option>
          ))}
        </select>

        <select
          value={params.source ?? ""}
          onChange={(e) =>
            onParamsChange({
              source: e.target.value as CustomerSource | "",
              page: 1,
            })
          }
          aria-label="Filter by source"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
        >
          <option value="">All Sources</option>
          {(Object.keys(CUSTOMER_SOURCE_LABELS) as CustomerSource[]).map(
            (source) => (
              <option key={source} value={source}>
                {CUSTOMER_SOURCE_LABELS[source]}
              </option>
            ),
          )}
        </select>

        <select
          value={params.tag ?? ""}
          onChange={(e) =>
            onParamsChange({
              tag: e.target.value || undefined,
              page: 1,
            })
          }
          aria-label="Filter by tag"
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 md:col-span-2"
        >
          <option value="">All Tags</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </div>

      {hasFilters && (
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
