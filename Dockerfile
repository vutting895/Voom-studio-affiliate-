FROM node:22-slim

WORKDIR /app

# Install dependencies first for layer caching
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copy application source (excluding local state & secrets via .dockerignore)
COPY . .

# Verify TypeScript types and build frontend Vite bundle to dist/
RUN npm run lint && npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_OPTIONS="--import tsx"

EXPOSE 3000

# Keep the container probe aligned with Fly's public, unauthenticated health endpoint.
# Do not probe /api routes here: the API owner gate intentionally requires authentication.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]

