import { Tag as TagIcon } from "lucide-react";
import type { CustomerTagRelation } from "../types/customer.types";

export function CustomerTags({ tags }: { tags: CustomerTagRelation[] }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <TagIcon className="h-4 w-4 text-gray-400" aria-hidden="true" />
        <h2 className="text-base font-semibold text-gray-900">Tags</h2>
      </div>

      {tags.length === 0 ? (
        <p className="text-sm text-gray-500">No tags assigned yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {tags.map((rel) => (
            <span
              key={rel.tagId}
              className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700"
            >
              {rel.tag.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
