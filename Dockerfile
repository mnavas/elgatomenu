FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

# NEXT_PUBLIC_* values are written into the browser bundle at build time, so they
# come in as build arguments (from .env via docker-compose), not from a copied .env.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_TELEMETRY_DISABLED=1

COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/start.js ./start.js

USER nextjs

EXPOSE 3000
ENV PORT=3000
# Next standalone binds to $HOSTNAME, which Docker sets to the container id
ENV HOSTNAME="0.0.0.0"

# Health checks use 127.0.0.1: in Alpine "localhost" is ::1 and the server is IPv4
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

# start.js runs server.js and prints the "this computer / your network" links
CMD ["node", "start.js"]
