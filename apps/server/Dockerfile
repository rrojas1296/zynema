FROM node:24-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates ffmpeg \
    && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@12.26.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
RUN pnpm --filter server... install --frozen-lockfile

COPY apps/server/ apps/server/
WORKDIR /app/apps/server
RUN pnpm db:generate && pnpm build

ENV NODE_ENV=production
USER node
EXPOSE 8000
CMD ["node", "dist/main.js"]
