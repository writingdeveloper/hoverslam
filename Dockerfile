# ─── Build stage ─────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /build

# Copy workspace manifests first for better layer caching
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm install

# Copy sources
COPY tsconfig.base.json ./
COPY shared ./shared
COPY server ./server
COPY client ./client

# Build shared first, then patch its package.json so Node + tsc resolve dist/ output.
# `exports` uses conditional form with types: so tsc bundler resolution finds .d.ts.
RUN npm run build -w @hoverslam/shared && \
    ls -la shared/dist/ && \
    node -e "const f='./shared/package.json';const p=require(f);p.main='./dist/index.js';p.types='./dist/index.d.ts';p.exports={'.': {'types':'./dist/index.d.ts','default':'./dist/index.js'}};require('fs').writeFileSync(f, JSON.stringify(p, null, 2));" && \
    cat shared/package.json

# Build server (TypeScript -> dist/) and client (Vite -> dist/)
RUN npm run build -w @hoverslam/server && \
    npm run build -w @hoverslam/client

# ─── Runtime stage ───────────────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=2567
ENV CLIENT_DIST=/app/client-dist

# Copy node_modules + compiled output from build stage
COPY --from=build /build/package.json ./
COPY --from=build /build/node_modules ./node_modules
COPY --from=build /build/shared ./shared
COPY --from=build /build/server/dist ./server/dist
COPY --from=build /build/server/package.json ./server/package.json
COPY --from=build /build/client/dist ./client-dist

EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD wget -q -O - http://localhost:2567/healthz || exit 1

CMD ["node", "server/dist/index.js"]
