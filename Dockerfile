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

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3333/health || exit 1

CMD ["node", "dist/apps/api/main.js"]
