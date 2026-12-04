# Jeden image pre celú appku: Express backend (API) + zbuildený React frontend.
# Builduje ho server pri nasadení (deploy/deploy.sh), nie GitHub.

# --- frontend ---
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# VITE_API_URL=/api je vo frontend/.env.production (API beží na tej istej doméne)
RUN npm run build

# --- runtime ---
FROM node:22-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY backend/package*.json ./
COPY backend/prisma ./prisma/
# Prisma CLI (devDependency) ostáva v image: deploy.sh ním zosúlaďuje schému DB (prisma db push)
RUN npm ci --no-audit --no-fund && npx prisma generate && npm cache clean --force
COPY backend/src ./src
COPY --from=web /web/dist ./public
USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
