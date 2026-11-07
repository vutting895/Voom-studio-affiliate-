FROM node:22-slim

WORKDIR /app

# Install dependencies first for layer caching
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copy application source (excluding local state & secrets via .dockerignore)
COPY . .

# These are public browser configuration values only. Never pass service-role or other secret keys.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY

# Verify TypeScript types and build frontend Vite bundle to dist/
RUN npm run lint && npm run build

ENV NODE_ENV=production
ENV PORT=3000
ENV NODE_OPTIONS="--import tsx"

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]

