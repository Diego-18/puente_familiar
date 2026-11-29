# --- Build ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json prisma.config.ts tsconfig.json ./
# `npm ci` genera el cliente de Prisma (postinstall): necesita el esquema y el
# tsconfig; sin este, el cliente importa archivos `.ts` y la app no arranca.
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

# --- Runtime ---
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# `prisma migrate deploy` se ejecuta con esta imagen antes de arrancar.
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY package*.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
