# Kestrel BioLabs — 生产镜像
#
# 构建（构建上下文必须是项目根目录）：
#   docker build -f deploy/Dockerfile -t kestrel-biolabs .
#
# 运行：
#   docker run -d --name kestrel-biolabs \
#     -p 127.0.0.1:8080:8080 \
#     -v kestrel-data:/app/data \
#     -e PUBLIC_ORIGIN=https://your-domain.com \
#     -e ADMIN_PASSWORD='换成你的强口令' \
#     kestrel-biolabs
#
# 注意：本项目零运行时依赖，不需要 npm install，镜像里也没有 node_modules。

FROM node:22-alpine

ENV NODE_ENV=production \
    DATA_DIR=/app/data \
    HOST=0.0.0.0 \
    PORT=8080

WORKDIR /app

# 只复制运行必需的文件；deploy/、tests/、scripts/ 与文档都不进镜像
COPY package.json ./
COPY server ./server
COPY assets ./assets
COPY favicon.svg ./
COPY index.html products.html product.html reports.html about.html contact.html admin.html ./

# 数据目录必须属于运行用户，否则挂载卷之后无法写入
RUN mkdir -p /app/data/uploads /app/data/backups \
    && chown -R node:node /app

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]
