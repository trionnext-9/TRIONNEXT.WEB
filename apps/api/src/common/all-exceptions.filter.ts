import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@trionnext/db';
import {
  type ApiErrorBody,
  ERROR_HTTP_STATUS,
  ERROR_MESSAGES_TH,
  ErrorCode,
  InvalidStateTransitionError,
} from '@trionnext/shared';
import { type Request, type Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { ZodError } from 'zod';

import { ApiException } from './api-exception';

const STATUS_TO_CODE: Partial<Record<number, ErrorCode>> = {
  400: ErrorCode.VALIDATION_FAILED,
  401: ErrorCode.UNAUTHENTICATED,
  403: ErrorCode.FORBIDDEN,
  404: ErrorCode.NOT_FOUND,
  429: ErrorCode.RATE_LIMITED,
};

/** แปลงทุก error เป็นรูปแบบเดียว { error: { code, message, details, requestId } } */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { id?: string }>();
    const requestId = String(req.id ?? res.getHeader('x-request-id') ?? '');

    const { status, body } = this.toBody(exception);
    if (status >= 500)
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    res.status(status).json({ error: { ...body, requestId } } satisfies ApiErrorBody);
  }

  private toBody(exception: unknown): {
    status: number;
    body: Omit<ApiErrorBody['error'], 'requestId'>;
  } {
    if (exception instanceof ApiException) {
      return {
        status: exception.getStatus(),
        body: { code: exception.code, message: exception.message, details: exception.details },
      };
    }
    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError();
      return {
        status: 400,
        body: {
          code: ErrorCode.VALIDATION_FAILED,
          message: ERROR_MESSAGES_TH.VALIDATION_FAILED,
          details: { issues: zodError instanceof ZodError ? zodError.issues : [] },
        },
      };
    }
    if (exception instanceof InvalidStateTransitionError) {
      return {
        status: ERROR_HTTP_STATUS.INVALID_STATE_TRANSITION,
        body: {
          code: ErrorCode.INVALID_STATE_TRANSITION,
          message: ERROR_MESSAGES_TH.INVALID_STATE_TRANSITION,
          details: { from: exception.from, to: exception.to },
        },
      };
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError && exception.code === 'P2025') {
      return {
        status: 404,
        body: { code: ErrorCode.NOT_FOUND, message: ERROR_MESSAGES_TH.NOT_FOUND },
      };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const code =
        STATUS_TO_CODE[status] ??
        (status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.VALIDATION_FAILED);
      return { status, body: { code, message: ERROR_MESSAGES_TH[code] } };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { code: ErrorCode.INTERNAL_ERROR, message: ERROR_MESSAGES_TH.INTERNAL_ERROR },
    };
  }
}
