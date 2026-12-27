# Baustufe: Abhängigkeiten und Anwendung
FROM node:26-alpine AS bau
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --cache /tmp/npm && rm -rf /tmp/npm
COPY tsconfig.json vite.config.ts playwright.config.ts content-plugin.ts index.html ./
COPY scripts ./scripts
COPY backend ./backend
COPY content ./content
COPY tests ./tests
COPY public ./public
COPY src ./src
RUN npm run build

# Laufstufe: nur Server und fertige Dateien, ohne node_modules
FROM node:26-alpine
WORKDIR /app
ENV HOST=0.0.0.0 PORT=4373
COPY --from=bau /app/dist ./dist
COPY backend ./backend
COPY package.json ./
USER node
EXPOSE 4373
CMD ["node", "backend/server.mjs"]
