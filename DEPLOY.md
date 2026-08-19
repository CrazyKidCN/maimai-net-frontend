# 在自己的服务器上部署 maimai-net.cn

本站是 Node 服务（不是纯静态页）。服务器需要 **Node.js 22+**。

登录功能可以关掉，曲库和封面都在仓库里，不需要数据库。

## 1. 拿到源码

解压本压缩包到服务器，例如 `/var/www/maimai-net`。`node_modules` 不用带，在服务器上再装。

封面不在压缩包里（太大）。从你的曲库仓库拉取后放到 `public/covers/`：

```bash
git clone --depth 1 https://github.com/CrazyKidCN/maimaiDX-CN-songs-database.git /tmp/maimai-db
mkdir -p public/covers
cp /tmp/maimai-db/cover/* public/covers/
```

文件名必须和 `maidata.json` 里的 `image_file` 一致。

## 2. 安装并构建

```bash
cd /var/www/maimai-net
export VITE_AUTH_ENABLED=false
export VITE_PUBLIC_HOSTNAME=maimai-net.cn
npm ci
npm run build:server
```

产物在 `.output/`。之后启动：

```bash
export PORT=3000
export HOST=0.0.0.0
export VITE_AUTH_ENABLED=false
npm start
```

浏览器访问 `http://服务器IP:3000` 能打开就说明构建成功。

## 3. 用 systemd 常驻

`/etc/systemd/system/maimai-net.service`：

```ini
[Unit]
Description=maimai-net.cn
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/maimai-net
Environment=PORT=3000
Environment=HOST=0.0.0.0
Environment=VITE_AUTH_ENABLED=false
Environment=VITE_PUBLIC_HOSTNAME=maimai-net.cn
ExecStart=/usr/bin/node .output/server/index.mjs
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now maimai-net
```

## 4. Nginx 反代 + HTTPS

把 `maimai-net.cn` 的 A 记录指到服务器 IP。证书可用 certbot。

```nginx
server {
    listen 80;
    server_name maimai-net.cn www.maimai-net.cn;
    return 301 https://maimai-net.cn$request_uri;
}

server {
    listen 443 ssl http2;
    server_name maimai-net.cn www.maimai-net.cn;

    ssl_certificate     /etc/letsencrypt/live/maimai-net.cn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/maimai-net.cn/privkey.pem;

    client_max_body_size 8m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

封面很多，Nginx 可以顺手开缓存：

```nginx
location /covers/ {
    proxy_pass http://127.0.0.1:3000;
    proxy_cache_valid 200 7d;
    add_header Cache-Control "public, max-age=604800";
}
```

## 5. 以后更新

覆盖源码后重新构建并重启：

```bash
cd /var/www/maimai-net
export VITE_AUTH_ENABLED=false
export VITE_PUBLIC_HOSTNAME=maimai-net.cn
npm ci
npm run build:server
sudo systemctl restart maimai-net
```

曲库 JSON 更新时，替换 `src/data/maidata.json` 和 `public/covers/`，再执行上面三步即可。
