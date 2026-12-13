# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=1000:1000 /app/node_modules /app/node_modules
COPY --chown=1000:1000 package.json server.js mistral.json ./
COPY --chown=1000:1000 lib ./lib
COPY --chown=1000:1000 public ./public
RUN addgroup -g 1000 app && adduser -u 1000 -G app -D -s /sbin/nologin app
USER 1000:1000
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --retries=5 --start-period=30s \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/health/live" >/dev/null 2>&1 || exit 1
CMD ["node", "server.js"]
