# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/townhall/package.json apps/townhall/
COPY packages/legitblock-utils/package.json packages/legitblock-utils/
COPY packages/forum-core/package.json packages/forum-core/
COPY packages/common-types/package.json packages/common-types/
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/townhall/node_modules ./apps/townhall/node_modules
COPY --from=deps /repo/packages ./packages
COPY . .
RUN pnpm --filter townhall build

FROM node:24-alpine AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    LEGITBLOCK_DATA_DIR=/data/legitblock \
    FORUM_DATA_DIR=/data/forum
RUN addgroup -S -g 10001 townhall && adduser -S -u 10001 -G townhall townhall \
 && mkdir -p /data/legitblock /data/forum && chown -R 10001:10001 /data
WORKDIR /app
COPY --from=build --chown=10001:10001 /repo/apps/townhall/.next/standalone ./
COPY --from=build --chown=10001:10001 /repo/apps/townhall/.next/static ./apps/townhall/.next/static
USER 10001
EXPOSE 3000
VOLUME ["/data"]
CMD ["node", "apps/townhall/server.js"]
