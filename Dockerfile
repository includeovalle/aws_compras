FROM node:26-alpine AS base
WORKDIR /app

# 1. Dependencias completas del backend
FROM base AS backend-deps
COPY package*.json ./
RUN npm ci

# 2. Compilar backend a /app/dist
FROM backend-deps AS backend-build
COPY tsconfig.json tsconfig.build.json drizzle.config.ts ./
COPY config.ts index.ts utils.ts ./
COPY utils ./utils
COPY db ./db
COPY lib ./lib
COPY middleware ./middleware
COPY src ./src
COPY scripts ./scripts
RUN npm run build

# 3. Dependencias, archivos y build del frontend -> /app/frontend/dist
FROM base AS frontend-build
RUN apk add --no-cache bash gawk
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/analizar ./analizar
COPY frontend/components ./components
COPY frontend/equipos ./equipos
COPY frontend/login ./login
COPY frontend/public ./public
COPY frontend/registrar-productos ./registrar-productos
COPY frontend/styles ./styles
COPY frontend/index.html frontend/main.js frontend/templates.html frontend/vite.config.js ./
RUN npm run build

WORKDIR /app
COPY scripts ./scripts
RUN chmod +x ./scripts/templateInjector.sh && ./scripts/templateInjector.sh
# 4. Imagen final de runtime (Node 26, solo producción + psql)
FROM base AS runner
ENV NODE_ENV=production
ENV PROJECT_ROOT=/app
WORKDIR /app

RUN apk add --no-cache postgresql-client \
  && addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package*.json ./
RUN npm ci --include=dev && npm cache clean --force 

COPY --from=backend-build --chown=appuser:appgroup /app/dist ./dist
COPY --from=backend-build --chown=appuser:appgroup /app/config.ts ./config.ts
COPY --from=backend-build --chown=appuser:appgroup /app/utils.ts ./utils.ts
COPY --from=backend-build --chown=appuser:appgroup /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=backend-build --chown=appuser:appgroup /app/db ./db
COPY --from=frontend-build --chown=appuser:appgroup /app/frontend/dist ./frontend/dist

USER appuser
EXPOSE 3005
CMD ["node", "dist/index.js"]
