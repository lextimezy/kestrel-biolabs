# Kestrel BioLabs 纯静态站 — Docker 镜像
# 构建上下文必须是 kestrel-biolabs 项目根目录：
#   docker build -f deploy/Dockerfile -t kestrel-biolabs .

FROM nginx:1.27-alpine

# 删除默认站点配置
RUN rm -f /etc/nginx/conf.d/default.conf

# 复制站点文件（只复制上线必需文件，排除 screenshots / CHECK_REPORT / deploy / .workbuddy）
COPY index.html products.html product.html reports.html about.html contact.html admin.html /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets

# 复制站点配置（容器版：root 指向 /usr/share/nginx/html）
COPY deploy/nginx-docker.conf /etc/nginx/conf.d/kestrel.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
