# Tasks List frontend

Vue 3 and Vite frontend for the Django/DRF application.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Set `VITE_ENV_API` in a local `.env` file to the public origin serving the Django API, for example `https://api.example.com`. `VITE_WS_URL` is optional; when omitted, the Channels WebSocket URL is derived from `VITE_ENV_API`.

## Build and run with Docker

The image builds the frontend with Node and serves the static output using Nginx. The API URL is embedded in the frontend at image-build time.

```sh
docker build --build-arg VITE_ENV_API=https://api.example.com -t tasks-list-frontend .
docker run --rm -p 8080:8080 tasks-list-frontend
```

Open `http://localhost:8080`. To use a non-default Channels URL, also pass `--build-arg VITE_WS_URL=wss://api.example.com/ws/todo/` to `docker build`.

## Deploy on Render

1. Create a Render Blueprint from this repository, or create a Docker web service using the repository root as its Docker context.
2. Set the required `VITE_ENV_API` environment variable to the public origin of the Django API (without an endpoint path). Set `VITE_WS_URL` only if the WebSocket endpoint cannot be derived as `ws(s)://<API host>/ws/todo/`.
3. Deploy the service. It listens on Render's `PORT` and exposes `/healthz` for health checks.

The Render blueprint is in `render.yaml`. Because Vite embeds `VITE_*` values during the image build, changing the API or WebSocket URL requires a new deployment.

Configure the Django deployment separately to allow the frontend's Render origin and the `Authorization` header through CORS, and ensure the Channels endpoint is publicly reachable over `wss://` in production.

Render does not provide Kubernetes clusters. This repository configures Docker and Render deployment only; it does not include Kubernetes manifests.
