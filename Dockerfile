# docker build -t vaninci .
# docker run -d --name vaninci --restart unless-stopped -p 127.0.0.1:4321:4321 -v vaninci:/data -e SITE_URL=https://example.org -e ADMIN_KEY=sixteen-or-more-characters vaninci

# This exact image, so that the same sources always give the same container. For a newer Node change the tag and the digest
# together: docker buildx imagetools inspect node:26-slim
ARG NODE=node:26.15.1-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e

FROM ${NODE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
# where visitors can write to; the privacy page shows it
ARG VITE_CONTACT=
RUN npm run build

FROM ${NODE}
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321 DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force && install -d -o node -g node /data
# the server runs from its sources; of the engine it needs the file that checks and unpacks drawings
COPY src/engine/codec.ts src/engine/types.ts src/engine/
COPY server server
COPY --from=build /app/dist dist
USER node
VOLUME /data
EXPOSE 4321
HEALTHCHECK --start-period=10s CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "server/index.ts"]
