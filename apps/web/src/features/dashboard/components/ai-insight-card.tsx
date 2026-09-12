import { Sparkles, ArrowRight } from "lucide-react";
import type { DashboardData } from "../types/dashboard";

interface AiInsightCardProps {
  insight: DashboardData["aiInsight"];
}

export function AiInsightCard({ insight }: AiInsightCardProps) {
  const isUnavailable = !insight || insight.status === "unavailable";

  return (
    <div className="flex flex-col rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2 text-indigo-600">
        <Sparkles size={20} />
        <h3 className="font-semibold">AI Insight</h3>
      </div>

      <div className="mb-6 flex-1">
        <p
          className={`text-sm ${isUnavailable ? "text-gray-500" : "text-gray-900"}`}
        >
          {insight?.message ||
            "Your business insights will appear here once enough data is available."}
        </p>
      </div>

      <button className="flex w-fit items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700">
        Learn More <ArrowRight size={16} />
      </button>
    </div>
  );
}
