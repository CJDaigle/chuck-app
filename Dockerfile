# Multi-stage build for React app
# Stage 1: Build the React app
FROM node:18-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies
RUN npm install

# Copy source code
COPY . .

# Build the app
RUN npm run build

# Stage 2: Serve with Node
FROM node:18-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=80

# Copy package files (for production install)
COPY package*.json ./

# Install production dependencies only
RUN npm install --omit=dev

# Copy build output + server
COPY --from=build /app/build ./build
COPY --from=build /app/server.js ./server.js

EXPOSE 80

CMD ["node", "server.js"]
