FROM node:20-alpine AS base
RUN apk add --no-cache openssl libc6-compat
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS manifests
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/game-engine/package.json ./packages/game-engine/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json

FROM manifests AS builder
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @typing-adventure/db db:generate

ARG NEXT_PUBLIC_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_URL=$NEXT_PUBLIC_URL \
    NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1

RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    AUTH_SECRET="build-placeholder-not-used-at-runtime" \
    pnpm build \
    && rm -rf apps/web/.next/cache apps/web/.next/standalone \
    && find apps/web/src packages/*/src -type d -name __tests__ -prune -exec rm -rf {} +

FROM manifests AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter "@typing-adventure/web..." \
    && rm -rf node_modules/.pnpm/@playwright+test@* \
              node_modules/.pnpm/playwright@* \
              node_modules/.pnpm/playwright-core@* \
    && find . -type l ! -exec test -e {} \; -exec rm {} +
COPY packages/db/prisma ./packages/db/prisma
RUN pnpm --filter @typing-adventure/db db:generate

FROM base AS runner
ARG NEXT_PUBLIC_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_SENTRY_DSN
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NEXT_PUBLIC_URL=$NEXT_PUBLIC_URL \
    NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=prod-deps /app ./
COPY --from=builder /app/packages/db/src ./packages/db/src
COPY --from=builder /app/packages/game-engine/src ./packages/game-engine/src
COPY --from=builder /app/packages/i18n/src ./packages/i18n/src
COPY --from=builder /app/apps/web/server.ts /app/apps/web/next.config.ts /app/apps/web/tsconfig.json ./apps/web/
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/src ./apps/web/src
COPY --from=builder --chown=node:node /app/apps/web/.next ./apps/web/.next
USER node
WORKDIR /app/apps/web
EXPOSE 3000
CMD ["node", "--import", "tsx", "server.ts"]
