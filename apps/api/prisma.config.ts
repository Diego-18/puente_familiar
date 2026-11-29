import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Las migraciones usan la conexión directa, no la del pool. Sin `env()` porque
  // generar el cliente no necesita base de datos.
  datasource: { url: process.env.DIRECT_URL },
});
