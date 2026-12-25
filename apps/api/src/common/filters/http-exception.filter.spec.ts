import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  HttpExceptionFilter,
  type ApiErrorResponse,
} from './http-exception.filter';

function createMockHost() {
  const json = jest.fn<void, [ApiErrorResponse]>();
  const status = jest.fn(() => ({ json }));
  const response = { status, json };
  const request = { method: 'POST', url: '/api/v1/organizations' };

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('HttpExceptionFilter', () => {
  const filter = new HttpExceptionFilter();

  beforeEach(() => {
    jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('normalizes 401 exceptions to AUTH_REQUIRED', () => {
    const { host, status, json } = createMockHost();
    filter.catch(new UnauthorizedException('Token expired'), host);

    expect(status).toHaveBeenCalledWith(401);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Token expired',
      code: 'AUTH_REQUIRED',
    });
  });

  it('normalizes 403, 404, and 409 exceptions', () => {
    const forbidden = createMockHost();
    filter.catch(new ForbiddenException('Access denied'), forbidden.host);
    expect(forbidden.status).toHaveBeenCalledWith(403);
    expect(forbidden.json).toHaveBeenCalledWith({
      success: false,
      message: 'Access denied',
      code: 'FORBIDDEN',
    });

    const notFound = createMockHost();
    filter.catch(new NotFoundException('Resource not found'), notFound.host);
    expect(notFound.status).toHaveBeenCalledWith(404);
    expect(notFound.json).toHaveBeenCalledWith({
      success: false,
      message: 'Resource not found',
      code: 'NOT_FOUND',
    });

    const conflict = createMockHost();
    filter.catch(new ConflictException('Already exists'), conflict.host);
    expect(conflict.status).toHaveBeenCalledWith(409);
    expect(conflict.json).toHaveBeenCalledWith({
      success: false,
      message: 'Already exists',
      code: 'CONFLICT',
    });
  });

  it('normalizes class-validator array messages into VALIDATION_ERROR', () => {
    const { host, status, json } = createMockHost();
    filter.catch(
      new BadRequestException([
        'name should not be empty',
        'email must be an email',
      ]),
      host,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'name should not be empty',
      code: 'VALIDATION_ERROR',
      errors: [
        { message: 'name should not be empty' },
        { message: 'email must be an email' },
      ],
    });
  });

  it('preserves structured field errors on 422 VALIDATION_ERROR', () => {
    const { host, status, json } = createMockHost();
    filter.catch(
      new UnprocessableEntityException({
        code: 'VALIDATION_ERROR',
        message: 'Organization name is required',
        errors: [{ field: 'name', message: 'Name is required' }],
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(422);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: 'Organization name is required',
      code: 'VALIDATION_ERROR',
      errors: [{ field: 'name', message: 'Name is required' }],
    });
  });

  it('hides internal details for 500 HttpException', () => {
    const { host, status, json } = createMockHost();
    filter.catch(
      new InternalServerErrorException(
        'PrismaClientKnownRequestError: SELECT * FROM users',
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: "We couldn't complete your request. Please try again.",
      code: 'SERVER_ERROR',
    });
  });

  it('hides internal details for unhandled runtime errors', () => {
    const { host, status, json } = createMockHost();
    filter.catch(new Error('ECONNREFUSED 127.0.0.1:5432'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: "We couldn't complete your request. Please try again.",
      code: 'SERVER_ERROR',
    });
  });
});
