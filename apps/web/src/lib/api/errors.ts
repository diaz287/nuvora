import type { ApiErrorCode, ApiErrorPayload, ApiFieldError } from "./types";

export class ApiClientError extends Error {
  public readonly success = false as const;
  public readonly code: ApiErrorCode;
  public readonly status: number;
  public readonly errors?: ApiFieldError[];

  constructor(payload: Omit<ApiErrorPayload, "success"> & { status: number }) {
    super(payload.message);
    this.name = "ApiClientError";
    this.code = payload.code;
    this.status = payload.status;
    this.errors = payload.errors;
  }
}

function mapStatusToCode(status: number): ApiErrorCode {
  switch (status) {
    case 401:
      return "AUTH_EXPIRED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 422:
      return "VALIDATION_ERROR";
    case 429:
      return "RATE_LIMITED";
    case 400:
      return "BAD_REQUEST";
    default:
      return status >= 500 ? "SERVER_ERROR" : "UNKNOWN_ERROR";
  }
}

export function isApiClientError(err: unknown): err is ApiClientError {
  return err instanceof ApiClientError;
}

const GENERIC_SERVER_ERROR =
  "We couldn't complete your request. Please try again.";

function isFieldErrorArray(value: unknown): value is ApiFieldError[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Record<string, unknown>).message === "string" &&
        ((item as Record<string, unknown>).field === undefined ||
          typeof (item as Record<string, unknown>).field === "string"),
    )
  );
}

export function normalizeApiError(
  status: number,
  rawBody: unknown,
): ApiClientError {
  if (status >= 500) {
    return new ApiClientError({
      status,
      code: "SERVER_ERROR",
      message: GENERIC_SERVER_ERROR,
    });
  }

  const record =
    typeof rawBody === "object" && rawBody !== null
      ? (rawBody as Record<string, unknown>)
      : {};

  let code: ApiErrorCode =
    typeof record.code === "string"
      ? (record.code as ApiErrorCode)
      : mapStatusToCode(status);

  let errors: ApiFieldError[] | undefined =
    isFieldErrorArray(record.errors) && record.errors.length > 0
      ? record.errors
      : undefined;

  let message = "Request failed.";
  if (Array.isArray(record.message)) {
    const messages = record.message.filter(
      (m): m is string => typeof m === "string" && m.length > 0,
    );
    if (!errors && messages.length > 0) {
      errors = messages.map((msg) => ({ message: msg }));
    }
    if (status === 400 && typeof record.code !== "string") {
      code = "VALIDATION_ERROR";
    }
    message = messages[0] ?? "Validation failed.";
  } else if (typeof record.message === "string" && record.message.length > 0) {
    message = record.message;
  }

  return new ApiClientError({ status, code, message, errors });
}

export function normalizeNetworkError(err: unknown): ApiClientError {
  if (isApiClientError(err)) return err;

  return new ApiClientError({
    status: 0,
    code: "NETWORK_ERROR",
    message:
      "Nuvora couldn't reach the server. Check your connection and try again.",
  });
}
