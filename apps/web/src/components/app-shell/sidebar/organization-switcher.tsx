"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  useMyOrganizations,
  useOrganization,
  useSwitchOrganization,
} from "@/features/organization/hooks/useOrganization";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";

export function OrganizationSwitcher() {
  const { data: user } = useAuth();
  const hasActiveOrg = Boolean(user?.activeOrganizationId);
  const { data, isLoading } = useOrganization(hasActiveOrg);
  const { data: organizations } = useMyOrganizations(Boolean(user));
  const switchOrganization = useSwitchOrganization();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (isLoading) {
    return <Skeleton className="h-10 w-full rounded-md" />;
  }

  const organization = data?.organization;
  const role = data?.membership?.role;

  const handleSwitch = (organizationId: string, name: string) => {
    if (organizationId === organization?.id) {
      setIsOpen(false);
      return;
    }

    switchOrganization.mutate(organizationId, {
      onSuccess: () => {
        setIsOpen(false);
        toast({
          variant: "success",
          title: `Switched to ${name}`,
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to switch organization",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  const listItems =
    organizations && organizations.length > 0
      ? organizations
      : organization
        ? [
            {
              id: organization.id,
              name: organization.name,
              slug: organization.slug,
              role: role ?? "MEMBER",
              isActive: true,
            },
          ]
        : [];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-2 bg-gray-50 rounded-md border border-gray-200 hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-black"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <div className="flex flex-col text-left overflow-hidden">
          <span className="text-sm font-medium text-gray-900 truncate">
            {organization?.name || "No Organization"}
          </span>
          <span className="text-xs text-gray-500 capitalize">
            {role?.toLowerCase() || "User"}
          </span>
        </div>
        <ChevronDown className="h-4 w-4 text-gray-400" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          className="absolute top-full left-0 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg z-50 overflow-hidden"
          role="listbox"
        >
          <div className="max-h-60 overflow-y-auto py-1">
            {listItems.map((org) => (
              <button
                key={org.id}
                type="button"
                role="option"
                aria-selected={org.isActive}
                disabled={switchOrganization.isPending}
                onClick={() => handleSwitch(org.id, org.name)}
                className={`w-full px-2.5 py-2 flex items-center gap-2 text-left text-sm transition-colors hover:bg-gray-100 disabled:opacity-60 ${
                  org.isActive ? "bg-gray-50" : ""
                }`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center text-emerald-600">
                  {org.isActive && <Check className="h-4 w-4" aria-hidden="true" />}
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-medium text-gray-900">
                    {org.name}
                  </span>
                  <span className="text-xs text-gray-500 capitalize">
                    {org.role.toLowerCase()}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="border-t border-gray-200 p-1">
            <button
              type="button"
              className="w-full flex items-center gap-2 px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md"
              onClick={() => {
                setIsOpen(false);
                router.push("/onboarding/organization");
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create organization
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
