FROM node:24-alpine AS builder

WORKDIR /app

# Install global dependencies
RUN npm install -g @angular/cli

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the entire app
COPY . .

# Build the production bundle
RUN npm run build

# Production stage - Nginx
FROM nginx:alpine

COPY --from=builder /app/dist/ionic-modern/browser /usr/share/nginx/html

# Configure Nginx for SPA
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
