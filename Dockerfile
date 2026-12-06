FROM node:26-alpine AS build
RUN apk upgrade --no-cache
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# TanStack Start ships a Cloudflare worker by default; this app is served by a
# Node process, so build the node-server preset instead.
ENV NITRO_PRESET=node-server
RUN npm run build && npm prune --omit=dev

FROM node:26-alpine
# The date keys the build cache so this layer installs today's OS fixes; AppJet keeps it current on deploy.
RUN echo "os-refresh 2026-12-06" && apk upgrade --no-cache
WORKDIR /app
COPY --from=build /app ./
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
EXPOSE 3000
RUN mkdir -p /app /home/appjet && chown -R 10001:10001 /app /home/appjet
ENV HOME=/home/appjet
USER 10001:10001
# Nitro's node-server entry listens on 0.0.0.0:$PORT and serves .output/public.
CMD ["node",".output/server/index.mjs"]
