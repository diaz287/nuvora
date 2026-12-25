"use client";

import { Users, UserPlus } from "lucide-react";
import type { OrganizationMembership } from "../services/organization-api";

interface OrganizationMembersProps {
  currentUser?: {
    name: string;
    email: string;
  };
  membership: OrganizationMembership;
}

export function OrganizationMembers({
  currentUser,
  membership,
}: OrganizationMembersProps) {
  const joinedLabel = membership.joinedAt
    ? new Date(membership.joinedAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "-";

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-lg font-medium">Members</h2>
          <p className="text-sm text-gray-500">
            Manage people in your organization.
          </p>
        </div>
        <button
          disabled
          className="bg-black text-white px-3 py-2 text-sm rounded-md flex items-center gap-2 opacity-50 cursor-not-allowed"
        >
          <UserPlus className="h-4 w-4" />
          Invite Member
          <span className="bg-gray-100 text-gray-600 text-[10px] px-1.5 py-0.5 rounded uppercase">
            Soon
          </span>
        </button>
      </div>

      <div className="border border-gray-200 rounded-md overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Member
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Joined
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            <tr>
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="flex items-center">
                  <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                    <Users className="h-4 w-4 text-gray-500" />
                  </div>
                  <div className="ml-4">
                    <div className="text-sm font-medium text-gray-900">
                      {currentUser?.name || "You"}
                    </div>
                    <div className="text-sm text-gray-500">
                      {currentUser?.email || ""}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800 capitalize">
                  {membership.role.toLowerCase()}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {joinedLabel}
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                <button disabled className="text-gray-400 cursor-not-allowed">
                  Edit
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
