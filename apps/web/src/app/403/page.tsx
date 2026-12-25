"use client";

import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/ui/error-state";

export default function ForbiddenPage() {
  const router = useRouter();

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6">
      <ErrorState
        status={403}
        action={{
          label: "Go Back",
          onClick: () => router.back(),
        }}
      />
    </main>
  );
}
