# The web app is the same for every processor, so it is built once, on the computer that builds.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# No RUN below this line, then the image for ARM needs no ARM computer.
FROM node:24-alpine
LABEL org.opencontainers.image.title="HabitPuck" \
  org.opencontainers.image.description="A simple but powerful habit tracker for your home" \
  org.opencontainers.image.url="https://www.habitpuck.de" \
  org.opencontainers.image.source="https://github.com/habitpuck/habitpuck" \
  org.opencontainers.image.licenses="EUPL-1.2"
WORKDIR /app
ENV NODE_ENV=production HP_DATA_DIR=/data HP_PORT=8080
COPY LICENSE NOTICE THIRD-PARTY-NOTICES.txt web/package.json ./
COPY web/server ./server
COPY web/shared ./shared
COPY --from=build /app/dist ./dist
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/main.ts"]
