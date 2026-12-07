FROM node:22-bookworm-slim
WORKDIR /app
COPY start.mjs server.mjs mono.mjs vault.mjs rates.mjs finance.js ./
COPY index.html manifest.json sw.js icon.png upgrade.js ./
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
USER root
CMD ["node","start.mjs"]
