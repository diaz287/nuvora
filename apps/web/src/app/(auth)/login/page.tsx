"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { authApi } from "@/features/auth/services/auth-api";
import { resetAuthRedirectFlag } from "@/features/auth/session";
import { LoadingButton } from "@/components/ui/loading-button";
import { useToast } from "@/components/ui/toast";
import { isApiClientError } from "@/lib/api/errors";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      await authApi.login(values);
      resetAuthRedirectFlag();
      const user = await authApi.me();
      queryClient.setQueryData(["auth-me"], user);

      toast({
        variant: "success",
        title: "Signed in successfully",
      });

      if (user.activeOrganizationId) {
        router.push("/dashboard");
      } else {
        router.push("/onboarding/organization");
      }
    } catch (err: unknown) {
      if (isApiClientError(err)) {
        if (err.errors && err.errors.length > 0) {
          for (const fieldError of err.errors) {
            if (fieldError.field === "email" || fieldError.field === "password") {
              setError(fieldError.field, { message: fieldError.message });
            }
          }
        }
        if (err.status === 401) {
          setFormError("Invalid email or password. Please try again.");
        } else if (err.status === 429) {
          setFormError("Too many login attempts. Please wait a moment and try again.");
        } else {
          setFormError(err.message);
        }
        return;
      }

      setFormError("Unable to sign in right now. Please try again.");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-center">
          <Link href="/" className="text-lg font-bold text-gray-900">
            ◈ NUVORA
          </Link>
          <h1 className="mt-4 text-2xl font-bold text-gray-900">
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Enter your email and password to sign in to your workspace.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
            {errors.email && (
              <p className="text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
            {errors.password && (
              <p className="text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <LoadingButton
            type="submit"
            isPending={isSubmitting}
            loadingText="Signing in..."
            className="mt-2 w-full py-2.5"
          >
            Sign In
          </LoadingButton>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-medium text-gray-900 underline-offset-4 hover:underline"
          >
            Create account
          </Link>
        </p>
      </div>
    </div>
  );
}
