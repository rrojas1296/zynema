FROM node:24-slim AS build

WORKDIR /app
ENV COREPACK_HOME=/usr/local/share/corepack
COPY package.json ./
RUN corepack enable pnpm && corepack install

COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/package.json
RUN pnpm --filter web... install --frozen-lockfile

COPY apps/web/ apps/web/
RUN pnpm --filter web build

FROM nginx:stable-alpine
ENV ZYNEMA_API_UPSTREAM=http://server:8000
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
ENV NGINX_ENVSUBST_FILTER="^(ZYNEMA_API_UPSTREAM|NGINX_LOCAL_RESOLVERS)$"
COPY apps/web/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
