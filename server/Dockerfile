# The relay on its own, for Azure Container Apps. Build it from the project's folder:
#   docker build -f server/Dockerfile .
FROM node:24-alpine AS packages
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
# Only what the relay uses, in the versions the tests ran with.
COPY --from=packages /app/node_modules/ws node_modules/ws
COPY --from=packages /app/node_modules/obscenity node_modules/obscenity
COPY package.json ./
COPY server/*.js server/
USER node
EXPOSE 8080
CMD ["node", "server/index.js"]
