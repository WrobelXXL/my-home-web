FROM node:24-alpine AS bau
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG API_URL HOME_ASSISTANT
ENV API_URL=$API_URL HOME_ASSISTANT=$HOME_ASSISTANT NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=bau /app/.next/standalone ./
COPY --from=bau /app/.next/static ./.next/static
COPY --from=bau /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --start-period=15s CMD ["wget", "-qO/dev/null", "http://127.0.0.1:3000/"]
CMD ["node", "server.js"]
