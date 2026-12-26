FROM node@sha256:7fddd9ddeae8196abf4a3ef2de34e11f7b1a722119f91f28ddf1e99dcafdf114
WORKDIR /web
COPY package*.json ./
RUN --mount=type=secret,id=ca NODE_EXTRA_CA_CERTS=/run/secrets/ca npm ci --no-fund --no-audit
COPY src src
COPY index.html tsconfig.json server.mjs ./
RUN npm run build
RUN chmod 644 server.mjs && chmod -R a+rX dist
USER node
CMD ["node","server.mjs"]
