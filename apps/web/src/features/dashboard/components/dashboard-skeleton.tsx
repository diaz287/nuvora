export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6 p-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="mb-2 flex flex-col gap-2">
        <div className="h-8 w-48 rounded-md bg-gray-200" />
        <div className="h-4 w-64 rounded-md bg-gray-200" />
      </div>

      {/* KPI Grid Skeleton */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="flex h-[116px] flex-col justify-between rounded-xl border border-gray-100 bg-gray-50 p-6"
          >
            <div className="flex justify-between">
              <div className="h-4 w-20 rounded bg-gray-200" />
              <div className="h-8 w-8 rounded bg-gray-200" />
            </div>
            <div className="h-6 w-32 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column (Chart & Activity) */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          <div className="h-96 rounded-xl border border-gray-100 bg-gray-50" />
          <div className="h-72 rounded-xl border border-gray-100 bg-gray-50" />
        </div>

        {/* Right Column (AI Insight & Quick Actions) */}
        <div className="flex flex-col gap-6">
          <div className="h-48 rounded-xl border border-gray-100 bg-gray-50" />
          <div className="h-64 rounded-xl border border-gray-100 bg-gray-50" />
        </div>
      </div>
    </div>
  );
}
