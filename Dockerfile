FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
# postinstall Windows-only : scripts/ pas encore copié à ce stade
RUN npm ci --ignore-scripts

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ARG BACKEND_INTERNAL_URL=http://taraji-backend:3001
ARG AI_SERVICE_URL=http://taraji-flask:5001
ENV BACKEND_INTERNAL_URL=$BACKEND_INTERNAL_URL
ENV AI_SERVICE_URL=$AI_SERVICE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV BACKEND_INTERNAL_URL=http://taraji-backend:3001
ENV AI_SERVICE_URL=http://taraji-flask:5001
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 3000
CMD ["npm", "run", "start"]
