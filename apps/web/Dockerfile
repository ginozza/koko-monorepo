# ---- Build stage ----
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm install --ignore-scripts

COPY . .

# Build args injected by docker-compose (VITE_* vars must be available at build time)
ARG VITE_GOOGLE_CLIENT_ID
ENV VITE_GOOGLE_CLIENT_ID=${VITE_GOOGLE_CLIENT_ID}
ARG VITE_PLAUSIBLE_URL=https://plausible.kokoacademy.xyz
ENV VITE_PLAUSIBLE_URL=${VITE_PLAUSIBLE_URL}

# Build in production mode; lovable-tagger is skipped (not development mode)
RUN npm run build

# ---- Runtime stage ----
FROM nginx:1.27-alpine

# Remove default nginx config
RUN rm /etc/nginx/conf.d/default.conf

# Copy nginx config that proxies /api → API service
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
