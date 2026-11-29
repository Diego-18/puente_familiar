import {
  HttpStatus,
  INestApplication,
  RequestMethod,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { RequestIdMiddleware } from './middleware/request-id.middleware';
import { flattenValidationErrors } from './utils/validation';

/**
 * Configuración única del pipeline HTTP. La usa `main.ts` y la reutilizan las
 * pruebas E2E, para que lo testeado sea exactamente lo que se despliega.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get(ConfigService);
  const prefix = config.get<string>('API_PREFIX') ?? 'api/v1';
  const bodyLimit = config.get<string>('BODY_LIMIT') ?? '1mb';

  app.use(helmet());
  app.use(express.json({ limit: bodyLimit }));
  app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

  const requestId = new RequestIdMiddleware();
  app.use((req: Request, res: Response, next: NextFunction) => requestId.use(req, res, next));

  const configuredOrigins = config.get<string>('CORS_ORIGINS') ?? '*';
  app.enableCors({
    origin:
      configuredOrigins.trim() === '*'
        ? true
        : configuredOrigins
            .split(',')
            .map((origin) => origin.trim())
            .filter(Boolean),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
    exposedHeaders: ['Location', 'X-Request-Id'],
  });

  app.setGlobalPrefix(prefix, {
    exclude: [
      { path: 'health', method: RequestMethod.GET },
      { path: 'health/live', method: RequestMethod.GET },
      { path: 'health/ready', method: RequestMethod.GET },
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new UnprocessableEntityException({
          statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
          error: 'Unprocessable Entity',
          message: 'La petición contiene campos inválidos',
          errors: flattenValidationErrors(errors),
        }),
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Puente Familiar API')
    .setDescription('API REST base construida con NestJS y Spec-Driven Development')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('Auth')
    .addTag('Users')
    .addTag('Health')
    .build();
  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(app, swaggerConfig, { deepScanRoutes: true }),
  );
}
