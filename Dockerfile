FROM node:22-alpine AS build

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ARG VITE_ENV_API
ARG VITE_WS_URL
RUN if [ -z "$VITE_ENV_API" ]; then \
      echo "VITE_ENV_API must be set to the public Django API origin." >&2; \
      exit 1; \
    fi \
    && VITE_ENV_API="$VITE_ENV_API" VITE_WS_URL="$VITE_WS_URL" pnpm build

FROM nginx:alpine

ENV PORT=8080

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
