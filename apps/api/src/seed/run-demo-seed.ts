import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { seedDemo } from './demo.seed';

/** Uso: define `DEMO_PASSWORD` en la terminal y ejecuta `npm run db:seed:demo`. */
async function run(): Promise<void> {
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error('Define DEMO_PASSWORD para crear las cuentas de la demo');

  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const config = app.get(ConfigService);
    if (config.get('NODE_ENV') === 'production') {
      throw new Error('El seed de la demo no se ejecuta en producción');
    }
    // En memoria los datos se perderían al terminar el proceso.
    if (!config.get('DATABASE_URL')) throw new Error('El seed necesita DATABASE_URL');

    await seedDemo(app, password);
    new Logger('DemoSeed').log('Datos de la demo listos');
  } finally {
    await app.close();
  }
}

run().catch((error: unknown) => {
  new Logger('DemoSeed').error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
