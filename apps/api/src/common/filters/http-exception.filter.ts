import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

export type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'AUTH_INVALID'
  | 'AUTH_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN_ERROR';

export interface ApiFieldError {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: ApiErrorCode;
  errors?: ApiFieldError[];
}

const GENERIC_SERVER_ERROR =
  "We couldn't complete your request. Please try again.";

function mapStatusToCode(status: number): ApiErrorCode {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return 'BAD_REQUEST';
    case HttpStatus.UNAUTHORIZED:
      return 'AUTH_REQUIRED';
    case HttpStatus.FORBIDDEN:
      return 'FORBIDDEN';
    case HttpStatus.NOT_FOUND:
      return 'NOT_FOUND';
    case HttpStatus.CONFLICT:
      return 'CONFLICT';
    case HttpStatus.UNPROCESSABLE_ENTITY:
      return 'VALIDATION_ERROR';
    case HttpStatus.TOO_MANY_REQUESTS:
      return 'RATE_LIMITED';
    default:
      return status >= 500 ? 'SERVER_ERROR' : 'UNKNOWN_ERROR';
  }
}

function isFieldErrorArray(value: unknown): value is ApiFieldError[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Record<string, unknown>).message === 'string' &&
        ((item as Record<string, unknown>).field === undefined ||
          typeof (item as Record<string, unknown>).field === 'string'),
    )
  );
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    if (!(exception instanceof HttpException)) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );

      const payload: ApiErrorResponse = {
        success: false,
        message: GENERIC_SERVER_ERROR,
        code: 'SERVER_ERROR',
      };
      response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
      return;
    }

    const status = exception.getStatus();
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Server exception (${status}) on ${request.method} ${request.url}`,
        exception.stack,
      );

      const payload: ApiErrorResponse = {
        success: false,
        message: GENERIC_SERVER_ERROR,
        code: 'SERVER_ERROR',
      };
      response.status(status).json(payload);
      return;
    }

    const rawResponse = exception.getResponse();
    const body =
      typeof rawResponse === 'object' && rawResponse !== null
        ? (rawResponse as Record<string, unknown>)
        : {};

    let code: ApiErrorCode =
      typeof body.code === 'string'
        ? (body.code as ApiErrorCode)
        : mapStatusToCode(status);

    let errors: ApiFieldError[] | undefined;
    let message: string;

    if (isFieldErrorArray(body.errors) && body.errors.length > 0) {
      errors = body.errors;
    }

    if (Array.isArray(body.message)) {
      const messages = body.message.filter(
        (m): m is string => typeof m === 'string' && m.length > 0,
      );
      if (!errors && messages.length > 0) {
        errors = messages.map((msg) => ({ message: msg }));
      }
      if (status === HttpStatus.BAD_REQUEST && typeof body.code !== 'string') {
        code = 'VALIDATION_ERROR';
      }
      message = messages[0] ?? 'Validation failed';
    } else if (typeof body.message === 'string' && body.message.length > 0) {
      message = body.message;
    } else if (typeof rawResponse === 'string' && rawResponse.length > 0) {
      message = rawResponse;
    } else {
      message = exception.message || 'Request failed.';
    }

    const payload: ApiErrorResponse = {
      success: false,
      message,
      code,
      ...(errors ? { errors } : {}),
    };

    response.status(status).json(payload);
  }
}
