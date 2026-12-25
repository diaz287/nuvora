"use client";

import { useRouter } from "next/navigation";
import { ErrorState } from "@/components/ui/error-state";

export default function NotFoundPage() {
  const router = useRouter();

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-6">
      <ErrorState
        status={404}
        action={{
          label: "Go to Dashboard",
          onClick: () => router.push("/dashboard"),
        }}
      />
    </main>
  );
}
