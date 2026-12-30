# Multi-stage API image. Build from the repo root (npm workspaces, one lockfile):
#   docker build -f api/Dockerfile .

# ---------- Stage 1: build ----------
FROM node:24-alpine AS build
WORKDIR /app

# Manifests first so the npm ci layer is cached when only code changes.
# --ignore-scripts: chess.com's pieces must never be baked into the image.
COPY package.json package-lock.json ./
COPY api/package.json ./api/
COPY web/package.json ./web/
RUN npm ci -w api --ignore-scripts

COPY api ./api
# Compile, then reinstall without dev-only packages.
RUN npm run build -w api && npm ci -w api --omit=dev --ignore-scripts

# ---------- Stage 2: runtime ----------
FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/api

COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/api/package.json ./
COPY --from=build /app/api/dist ./dist
COPY --from=build /app/api/assets ./assets
COPY --from=build /app/api/scripts ./scripts

# Filled at container start, so the non-root user must be able to write here.
RUN mkdir -p assets/pieces/chesscom-neo && chown node:node assets/pieces/chesscom-neo

# Don't run as root.
USER node

# Documentation only; compose "ports:" publishes it.
EXPOSE 3001

# Download chess.com's pieces for reading (not shipped), then exec node so it receives SIGTERM.
# If the download fails the API still starts and reads other piece sets.
CMD ["sh", "-c", "node scripts/fetch-chesscom.mjs || echo 'Skipped chess.com pieces'; exec node dist/main.js"]
