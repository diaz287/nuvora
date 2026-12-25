"use client";

import { Bell, ChevronDown, LogOut, User as UserIcon } from "lucide-react";
import { authApi } from "@/features/auth/services/auth-api";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { MobileNavigation } from "../mobile-navigation";
import { Breadcrumb } from "./breadcrumb";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

export function Topbar() {
  const { data: user } = useAuth();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const initials = user?.name ? user.name.substring(0, 2).toUpperCase() : "US";

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await authApi.logout();
      toast({
        variant: "success",
        title: "Signed out successfully",
      });
    } catch {
      toast({
        variant: "info",
        title: "Signed out locally",
        description: "Your session has been cleared on this device.",
      });
    } finally {
      queryClient.clear();
      setIsLoggingOut(false);
      setIsLogoutDialogOpen(false);
      router.push("/login");
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-6">
      <div className="flex-1 flex items-center">
        <MobileNavigation />
        <Breadcrumb />
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Notifications"
          className="p-2 text-gray-400 hover:text-gray-500 relative"
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500 border-2 border-white" />
        </button>

        <div
          className="relative border-l border-gray-200 pl-4"
          ref={userMenuRef}
        >
          <button
            type="button"
            className="flex items-center gap-2 focus:outline-none"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
          >
            <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
              {user?.avatarUrl ? (
                <Image
                  src={user.avatarUrl}
                  alt={user.name}
                  width={32}
                  height={32}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-sm font-medium text-gray-600">
                  {initials}
                </span>
              )}
            </div>
            <div className="hidden sm:flex items-center gap-1">
              <span className="text-sm font-medium text-gray-700 leading-none">
                {user?.name || "Account"}
              </span>
              <ChevronDown className="h-4 w-4 text-gray-400" />
            </div>
          </button>

          {isUserMenuOpen && (
            <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-50 py-1">
              <div className="px-4 py-2 border-b border-gray-200 sm:hidden">
                <span className="block text-sm font-medium text-gray-900 truncate">
                  {user?.name}
                </span>
                <span className="block text-xs text-gray-500 truncate">
                  {user?.email}
                </span>
              </div>
              <Link
                href="/profile"
                className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                onClick={() => setIsUserMenuOpen(false)}
              >
                <UserIcon className="h-4 w-4 text-gray-400" />
                Profile
              </Link>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                onClick={() => {
                  setIsUserMenuOpen(false);
                  setIsLogoutDialogOpen(true);
                }}
              >
                <LogOut className="h-4 w-4 text-red-500" />
                Log out
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={isLogoutDialogOpen}
        title="Log out?"
        description="You will need to sign in again to access your workspace."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        destructive
        isPending={isLoggingOut}
        onConfirm={handleConfirmLogout}
        onCancel={() => setIsLogoutDialogOpen(false)}
      />
    </header>
  );
}
