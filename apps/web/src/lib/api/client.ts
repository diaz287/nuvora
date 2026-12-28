import {
  ApiClientError,
  isApiClientError,
  normalizeApiError,
  normalizeNetworkError,
} from "./errors";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

const ACCESS_TOKEN_KEY = "accessToken";

let refreshPromise: Promise<boolean> | null = null;
let onAuthFailure: (() => void) | null = null;

export function setAuthFailureHandler(handler: (() => void) | null) {
  onAuthFailure = handler;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors when restricted by the browser
  }
}

export function clearAccessToken() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch {
    // Ignore storage errors when restricted by the browser
  }
}

async function tryRefreshToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });

        if (!res.ok) {
          return false;
        }

        const body: unknown = await res.json().catch(() => null);
        if (
          typeof body === "object" &&
          body !== null &&
          "data" in body &&
          typeof (body as { data?: unknown }).data === "object" &&
          (body as { data: Record<string, unknown> }).data !== null &&
          typeof (body as { data: { accessToken?: unknown } }).data
            .accessToken === "string"
        ) {
          setAccessToken(
            (body as { data: { accessToken: string } }).data.accessToken,
          );
          return true;
        }

        return false;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

const AUTH_REFRESH_EXCLUDED_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];

function shouldAttemptRefresh(path: string): boolean {
  return !AUTH_REFRESH_EXCLUDED_PATHS.some((excluded) =>
    path.startsWith(excluded),
  );
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { _retry?: boolean } = {},
): Promise<T> {
  const { _retry = false, headers, ...rest } = options;
  const token = getAccessToken();

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch (err: unknown) {
    throw normalizeNetworkError(err);
  }

  if (response.status === 401 && !_retry && shouldAttemptRefresh(path)) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, _retry: true });
    }
    clearAccessToken();
    onAuthFailure?.();
  }

  let body: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      body = await response.json();
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw normalizeApiError(response.status, body);
  }

  return body as T;
}

export const api = {
  get: <T>(path: string, options?: Pick<RequestInit, "headers">) =>
    apiRequest<T>(path, { method: "GET", ...options }),
  post: <T>(
    path: string,
    payload?: unknown,
    options?: Pick<RequestInit, "headers">,
  ) =>
    apiRequest<T>(path, {
      method: "POST",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
      ...options,
    }),
  patch: <T>(
    path: string,
    payload?: unknown,
    options?: Pick<RequestInit, "headers">,
  ) =>
    apiRequest<T>(path, {
      method: "PATCH",
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
      ...options,
    }),
  delete: <T>(path: string, options?: Pick<RequestInit, "headers">) =>
    apiRequest<T>(path, { method: "DELETE", ...options }),
};

export { ApiClientError, isApiClientError };
