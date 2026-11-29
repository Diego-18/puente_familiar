// Credenciales ficticias, solo para las pruebas E2E. Se fijan antes de cargar la app.
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.ADMIN_PASSWORD = 'solo-para-pruebas-e2e';
// Vacía: las E2E usan memoria aunque `.env` apunte a una base de datos real.
process.env.DATABASE_URL = '';
