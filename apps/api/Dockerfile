# --- Build ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json prisma.config.ts ./
# `npm ci` genera el cliente de Prisma (postinstall): necesita el esquema.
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
COPY package*.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
