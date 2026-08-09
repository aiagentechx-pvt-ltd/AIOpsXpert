FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

RUN npx nx build api

FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/dist/apps/api ./dist/apps/api
COPY --from=builder /app/package*.json ./

RUN npm ci --omit=dev

# Include the storage module's package dependencies (multer, aws-sdk, etc.)
# If they are in the root package.json they will be installed above.

EXPOSE 3333

# 127.0.0.1, not localhost: inside these containers /etc/hosts maps localhost
# to both 127.0.0.1 and ::1, wget tries IPv6 first, and nothing listens there --
# so the probe fails against a perfectly healthy service.
# Probes $PORT, not a hardcoded 3333: compose runs this service on 4001, so a
# fixed port here would probe nothing. Falls back to 3333 when PORT is unset.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider "http://127.0.0.1:${PORT:-3333}/health" || exit 1

# The compiler's rootDir spans the workspace (dist/apps/api contains libs/ as
# well), so it preserves the full source path rather than flattening to
# dist/apps/api/main.js. The real entrypoint is nested:
#
#   dist/apps/api/apps/api/src/main.js
#
# Guarded at build time -- a wrong path here produces an image that builds and
# publishes cleanly, then crash-loops in production with MODULE_NOT_FOUND.
RUN test -f dist/apps/api/apps/api/src/main.js \
    || (echo "FATAL: compiled entrypoint not at the expected path; check nx build output layout" \
        && find dist -name 'main.js' | head -5 && exit 1)

CMD ["node", "dist/apps/api/apps/api/src/main.js"]
