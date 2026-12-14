FROM node:24-slim

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates ffmpeg \
    && rm -rf /var/lib/apt/lists/*
ENV COREPACK_HOME=/usr/local/share/corepack
COPY package.json ./
RUN corepack enable pnpm && corepack install

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json apps/server/package.json
RUN pnpm --filter server... install --frozen-lockfile

COPY apps/server/ apps/server/
WORKDIR /app/apps/server
RUN pnpm db:generate && pnpm build

ENV NODE_ENV=production
USER node
EXPOSE 8000
CMD ["node", "dist/main.js"]
