FROM node:20-alpine AS builder
WORKDIR /src
RUN npm install -g pnpm@9
COPY package.json pnpm-lock.yaml ./
RUN pnpm config set registry https://registry.npmmirror.com && \
    pnpm config set minimumReleaseAge 0 && \
    pnpm install --no-frozen-lockfile
COPY . .
RUN pnpm run build

FROM nginx:1.25-alpine
COPY --from=builder /src/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
