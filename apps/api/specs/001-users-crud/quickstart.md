# Quickstart — 001-users-crud

```bash
npm install
cp .env.example .env
npm run start:dev
```

Base URL: `http://localhost:3000/api/v1` · Docs: `http://localhost:3000/api/docs`

```bash
# Crear
curl -i -X POST http://localhost:3000/api/v1/users \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","name":"Ana López"}'

# Listar (paginado)
curl 'http://localhost:3000/api/v1/users?page=1&limit=10'

# Consultar / reemplazar / parchear / borrar
curl http://localhost:3000/api/v1/users/<id>
curl -X PUT http://localhost:3000/api/v1/users/<id> \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@example.com","name":"Ana López","role":"admin"}'
curl -X PATCH http://localhost:3000/api/v1/users/<id> \
  -H 'Content-Type: application/json' -d '{"name":"Ana Martín"}'
curl -i -X DELETE http://localhost:3000/api/v1/users/<id>

# Salud
curl http://localhost:3000/health/ready
```

Verificación completa:

```bash
npm run test:all
```

> El repositorio es en memoria: los datos se reinician al detener el proceso.
