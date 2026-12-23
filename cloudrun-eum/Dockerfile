# [2026-12-01] 이음챗 출입증 서버 — 빌드 문맥은 cloudrun-eum 폴더 하나(gcloud run deploy --source cloudrun-eum)
FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js mirror.js ./
USER node
EXPOSE 8080
CMD ["node", "server.js"]
