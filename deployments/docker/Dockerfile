# Stage 1: Build React + Vite Frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app

COPY app.config.json tiers.config.json ./
COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci

COPY frontend/ ./frontend/
RUN cd frontend && npm run build

# Stage 2: Lightweight Node Backend + Static Frontend Runtime
FROM node:22-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    DEPLOYMENT_MODE=docker \
    PORT=3000 \
    HOST=0.0.0.0 \
    NOTEPAD_DATA_DIR=/data

RUN mkdir -p /data && chown -R node:node /data

COPY --chown=node:node app.config.json tiers.config.json ./
COPY --chown=node:node backend/ ./backend/
COPY --chown=node:node --from=frontend-builder /app/frontend/dist ./frontend/dist

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "backend/server.js"]
