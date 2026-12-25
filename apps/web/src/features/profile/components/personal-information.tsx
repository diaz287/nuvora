"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useEffect } from "react";
import { useUpdateProfile } from "../hooks/useProfile";
import type { UserProfile } from "../services/profile-api";
import { useToast } from "@/components/ui/toast";
import { LoadingButton } from "@/components/ui/loading-button";
import { isApiClientError } from "@/lib/api/errors";

const profileSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function PersonalInformation({ user }: { user: UserProfile }) {
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
    },
  });

  useEffect(() => {
    reset({ name: user.name });
  }, [user.name, reset]);

  const onSubmit = (data: ProfileFormValues) => {
    updateProfile.mutate(data, {
      onSuccess: () => {
        toast({
          variant: "success",
          title: "Profile updated successfully",
        });
      },
      onError: (err) => {
        toast({
          variant: "error",
          title: "Failed to update profile",
          description: isApiClientError(err) ? err.message : undefined,
        });
      },
    });
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
      <h2 className="text-lg font-medium mb-4">Personal Information</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Email Address
          </label>
          <input
            type="email"
            value={user.email}
            disabled
            className="w-full border border-gray-300 bg-gray-50 rounded-md p-2 text-sm text-gray-500 cursor-not-allowed"
          />
          <p className="mt-1 text-xs text-gray-500">Email cannot be changed.</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Full Name
          </label>
          <input
            type="text"
            {...register("name")}
            className="w-full border border-gray-300 rounded-md p-2 text-sm"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>
          )}
        </div>
        <div className="flex justify-end pt-4">
          <LoadingButton
            type="submit"
            disabled={!isDirty || isSubmitting}
            isPending={updateProfile.isPending}
            loadingText="Saving..."
          >
            Save Changes
          </LoadingButton>
        </div>
      </form>
    </div>
  );
}
