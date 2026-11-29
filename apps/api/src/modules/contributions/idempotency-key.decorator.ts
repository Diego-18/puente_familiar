import {
  createParamDecorator,
  ExecutionContext,
  ParseUUIDPipe,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Request } from 'express';

export const IDEMPOTENCY_HEADER = 'Idempotency-Key';

/** Decorador propio porque Nest no aplica pipes a `@Headers`. */
const Header = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  context.switchToHttp().getRequest<Request>().get(IDEMPOTENCY_HEADER),
);

/** Cabecera obligatoria y con forma de UUID; si no, `422` (R5). */
export const IdempotencyKey = () =>
  Header(
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new UnprocessableEntityException({
          message: 'La petición contiene campos inválidos',
          errors: [{ field: IDEMPOTENCY_HEADER, message: 'Cabecera obligatoria con un UUID' }],
        }),
    }),
  );
