import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { REQUEST_ID_HEADER } from '../constants';
import type { FieldError } from '../utils/validation';

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  requestId: string;
  errors?: FieldError[];
}

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
};

/** Traduce cualquier excepción a RFC 7807 Problem Details. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const requestId = request.id ?? randomUUID();

    let status = 500;
    let detail = 'Ha ocurrido un error interno. Inténtelo de nuevo más tarde.';
    let errors: FieldError[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();

      if (typeof payload === 'string') {
        detail = payload;
      } else if (payload && typeof payload === 'object') {
        const body = payload as {
          message?: string | string[];
          errors?: FieldError[];
        };
        detail = Array.isArray(body.message)
          ? body.message.join('; ')
          : (body.message ?? TITLES[status] ?? exception.message);
        errors = body.errors;
      }
    } else {
      // Nunca exponer el error interno al cliente; sí registrarlo para diagnóstico.
      this.logger.error(
        `Error no controlado [${requestId}] ${request.method} ${request.originalUrl}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    if (!response.headersSent) {
      response.setHeader(REQUEST_ID_HEADER, requestId);
      response
        .status(status)
        .type('application/problem+json')
        .json({
          type: 'about:blank',
          title: TITLES[status] ?? 'Error',
          status,
          detail,
          instance: request.originalUrl,
          requestId,
          ...(errors?.length ? { errors } : {}),
        } satisfies ProblemDetails);
    }
  }
}
