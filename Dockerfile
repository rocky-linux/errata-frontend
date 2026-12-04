FROM node:20-alpine AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build

FROM nginx:alpine
# The entrypoint renders /etc/nginx/templates/*.template into /etc/nginx/conf.d/ at startup,
# substituting only API_UPSTREAM (so nginx's own $variables are left alone).
ENV API_UPSTREAM=http://apollo-server.apollo2production.svc.cluster.local:8000 \
    NGINX_ENVSUBST_FILTER=^API_UPSTREAM$
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8086
CMD ["nginx", "-g", "daemon off;"]
