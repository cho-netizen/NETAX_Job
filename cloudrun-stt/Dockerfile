# whisper.cpp v1.9.6(MIT) + large-v3-turbo q5_0(MIT, 574,041,195바이트) + 말소리 고르기 silero v6.2.0(MIT, 885,098바이트)
# 모델은 판 번호를 못박고 지문(sha256)을 맞대 본다 — 다르면 빌드가 멈춘다. 돌 때는 바깥에서 아무것도 받지 않는다.
FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl git cmake g++ make && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp /src \
 && cmake -S /src -B /src/build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF \
      -DGGML_NATIVE=OFF -DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON \
 && cmake --build /src/build -j 4 --target whisper-cli
RUN mkdir /models && cd /models \
 && curl -fsSLO https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin \
 && curl -fsSLO https://huggingface.co/ggml-org/whisper-vad/resolve/9ffd54a1e1ee413ddf265af9913beaf518d1639b/ggml-silero-v6.2.0.bin \
 && echo "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2  ggml-large-v3-turbo-q5_0.bin" > SUMS \
 && echo "2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987  ggml-silero-v6.2.0.bin" >> SUMS \
 && sha256sum -c SUMS

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libgomp1 && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/build/bin/whisper-cli /usr/local/bin/whisper-cli
COPY --from=build /models /models
WORKDIR /app
COPY package.json core.js job.js ./
ENV NODE_ENV=production
USER node
CMD ["node", "job.js"]
