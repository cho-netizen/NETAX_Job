# 서비스와 밤 작업이 같은 이미지를 쓴다(작업은 --command node --args index.js)
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production MODEL_DIR=/models ONNXRUNTIME_NODE_INSTALL=skip ONNXRUNTIME_NODE_INSTALL_CUDA=skip
COPY get-model.js ./
RUN node get-model.js /models
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY embed.js server.js index.js ./
# 짓는 자리에서 모델이 실제로 열리고 뜻을 가르는지 한 번 본다 — 안 되면 이미지가 만들어지지 않는다
COPY smoke.js ./
RUN node smoke.js
USER node
CMD ["node", "server.js"]
