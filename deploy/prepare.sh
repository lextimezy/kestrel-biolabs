#!/bin/bash
# 上线前占位替换脚本 — 在项目根目录执行
# 用法：bash deploy/prepare.sh your-domain.com you@example.com

set -e

DOMAIN="$1"
EMAIL="$2"

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
  echo "用法: bash deploy/prepare.sh <你的域名> <你的邮箱>"
  echo "例:   bash deploy/prepare.sh example.com research@example.com"
  exit 1
fi

echo ">>> 替换 canonical 域名: example-lab.com -> $DOMAIN"
sed -i "s|https://example-lab.com|https://$DOMAIN|g" \
  index.html products.html product.html reports.html about.html contact.html

echo ">>> 替换联系邮箱 -> $EMAIL"
sed -i "s|research@example-lab.com|$EMAIL|g" assets/js/data.js

echo ">>> 检查残留占位"
LEFT=$(grep -c "example-lab.com" *.html assets/js/data.js 2>/dev/null | grep -v ':0' || true)
if [ -n "$LEFT" ]; then
  echo "警告：仍有占位残留："
  echo "$LEFT"
else
  echo "完成：无占位残留。"
fi

echo ">>> 提示：后台口令默认 KB-ADMIN，请登录后台『数据管理』修改，或在 Nginx 加 Basic Auth。"
