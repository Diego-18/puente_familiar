import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './common/setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  configureApp(app);
  app.enableShutdownHooks();

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT') ?? 3000;
  const prefix = config.get<string>('API_PREFIX') ?? 'api/v1';

  await app.listen(port);
  new Logger('Bootstrap').log(
    `API lista en http://localhost:${port}/${prefix} · Swagger en http://localhost:${port}/api/docs`,
  );
}

void bootstrap();
