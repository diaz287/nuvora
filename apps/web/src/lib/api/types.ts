export type ApiErrorCode =
  | "AUTH_REQUIRED"
  | "AUTH_INVALID"
  | "AUTH_EXPIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "BAD_REQUEST"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "SERVER_ERROR"
  | "UNKNOWN_ERROR";

export interface ApiFieldError {
  field?: string;
  message: string;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  code: ApiErrorCode;
  status?: number;
  errors?: ApiFieldError[];
}
