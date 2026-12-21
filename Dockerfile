FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:26-slim
WORKDIR /app
USER 1000:1000
COPY --from=build --chown=1000:1000 /app/package.json /app/package-lock.json /app/tsconfig.json /app/next.config.ts /app/migrate.ts /app/design-team-read.ts /app/session-analyzer.ts /app/flight-record.ts /app/flight-record-command.ts ./
COPY --from=build --chown=1000:1000 /app/node_modules ./node_modules
COPY --from=build --chown=1000:1000 /app/.next ./.next
COPY --from=build --chown=1000:1000 /app/.next-back-office ./.next-back-office
COPY --from=build --chown=1000:1000 /app/src ./src
ENV HOSTNAME=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
