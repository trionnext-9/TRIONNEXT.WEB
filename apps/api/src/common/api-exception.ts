import { HttpException } from '@nestjs/common';
import { ERROR_HTTP_STATUS, ERROR_MESSAGES_TH, type ErrorCode } from '@trionnext/shared';

/** โยน error ด้วย code ตาม docs/04-api-spec.md §Errors */
export class ApiException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message ?? ERROR_MESSAGES_TH[code], ERROR_HTTP_STATUS[code]);
  }
}
