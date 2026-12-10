#!/usr/bin/env bash
# Kestrel BioLabs — systemd 部署脚本（Debian / Ubuntu 系）
#
# 在项目根目录执行：
#   sudo bash deploy/install.sh your-domain.com
#
# 做的事情：
#   1. 建系统用户 kestrel 与数据目录 /var/lib/kestrel-biolabs
#   2. 把项目文件同步到 /opt/kestrel-biolabs（不含 data / .git / tests）
#   3. 生成 /etc/kestrel-biolabs.env（含随机后台口令）
#   4. 安装并启动 systemd 服务
#
# 脚本可重复执行：已存在的 env 文件不会被覆盖。

set -euo pipefail

DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then
  echo "用法: sudo bash deploy/install.sh <你的域名>"
  exit 1
fi

APP_DIR=/opt/kestrel-biolabs
DATA_DIR=/var/lib/kestrel-biolabs
ENV_FILE=/etc/kestrel-biolabs.env
SERVICE=kestrel-biolabs
NODE_BIN="$(command -v node || true)"

if [ -z "$NODE_BIN" ]; then
  echo "未找到 node，请先安装 Node.js 20.11 或更高版本。"
  exit 1
fi

NODE_MAJOR="$("$NODE_BIN" -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 版本过低（当前 $("$NODE_BIN" -v)），需要 20.11+。"
  exit 1
fi

echo ">>> 创建用户与目录"
id -u kestrel >/dev/null 2>&1 || useradd --system --home "$DATA_DIR" --shell /usr/sbin/nologin kestrel
mkdir -p "$DATA_DIR/uploads" "$DATA_DIR/backups" "$APP_DIR"
chown -R kestrel:kestrel "$DATA_DIR"

echo ">>> 同步项目文件到 $APP_DIR"
# 先清掉上一版的代码目录：cp -r 不会删除已改名的文件，残留的旧 JS/CSS
# 会被静态服务继续对外提供，出现「改了没生效 / 删了还能访问」。
rm -rf "$APP_DIR/server" "$APP_DIR/assets"
for item in server assets package.json favicon.svg; do
  cp -r "$item" "$APP_DIR/"
done
rm -f "$APP_DIR"/*.html
cp ./*.html "$APP_DIR/"
# 部署脚本本身也带上，方便日后对照
mkdir -p "$APP_DIR/deploy"
cp -r deploy/* "$APP_DIR/deploy/"
chown -R root:root "$APP_DIR"

echo ">>> 写入环境变量文件"
if [ -f "$ENV_FILE" ]; then
  echo "    $ENV_FILE 已存在，保留原值"
else
  GENERATED_PASSWORD="$("$NODE_BIN" -e "console.log(require('crypto').randomBytes(15).toString('base64url'))")"
  cat > "$ENV_FILE" <<EOF
PUBLIC_ORIGIN=https://${DOMAIN}
DATA_DIR=${DATA_DIR}
HOST=127.0.0.1
PORT=8080
TRUST_PROXY=1
SECURE_COOKIE=auto
ADMIN_PASSWORD=${GENERATED_PASSWORD}
EOF
  chmod 600 "$ENV_FILE"
  echo "    已生成随机后台口令：${GENERATED_PASSWORD}"
  echo "    请立即登录 /admin.html 修改，然后执行：sudo rm -f ${DATA_DIR}/initial-password.txt"
fi

echo ">>> 安装 systemd 服务"
install -m 644 deploy/kestrel-biolabs.service "/etc/systemd/system/${SERVICE}.service"
systemctl daemon-reload
systemctl enable --now "$SERVICE"

echo ">>> 等待服务就绪"
for _ in $(seq 1 30); do
  if "$NODE_BIN" -e "fetch('http://127.0.0.1:8080/api/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    echo "    服务已就绪"
    break
  fi
  sleep 1
done

cat <<EOF

完成。接下来：

  1. 把 deploy/nginx.conf 复制到 /etc/nginx/conf.d/kestrel.conf，
     全局替换 your-domain.com 后执行 nginx -t && systemctl reload nginx
  2. 用 certbot 申请证书（HTTP-01 需先放开 80 端口的 /.well-known/acme-challenge/）
  3. 打开 https://${DOMAIN}/admin.html 登录后台，按「上线清单」逐项核对

常用命令：
  systemctl status ${SERVICE}
  journalctl -u ${SERVICE} -f
  systemctl restart ${SERVICE}

数据目录：${DATA_DIR}（内容、询盘、上传图片、备份、签名密钥，务必备份）

EOF
