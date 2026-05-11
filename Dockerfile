# syntax=docker/dockerfile:1.7
# Multi-stage build for the Materials Mission Control Next.js app.

ARG NODE_VERSION=20.18-alpine

# ----- deps -----------------------------------------------------------------
FROM node:${NODE_VERSION} AS deps
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml* ./
RUN apk add --no-cache python3 make g++ libc6-compat \
  && pnpm install --frozen-lockfile=false --prefer-offline

# ----- build ----------------------------------------------------------------
FROM node:${NODE_VERSION} AS builder
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm prisma:generate && pnpm build

# ----- runtime --------------------------------------------------------------
FROM node:${NODE_VERSION} AS runner
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache curl
COPY --from=builder /app/package.json /app/pnpm-lock.yaml* ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/next.config.js ./
EXPOSE 3000
CMD ["pnpm", "start"]
