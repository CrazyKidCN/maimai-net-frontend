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

## 5. SEO：搜索收录与分享卡片

页面是服务端渲染的，爬虫直接能读到曲库内容，不需要额外的预渲染。剩下要做的是域名和站长验证。

### 必须设置的环境变量

`VITE_PUBLIC_HOSTNAME` 决定 canonical、`og:url`、`og:image` 和 sitemap 里的绝对地址，**构建时**读取，所以每次 `npm run build:server` 前都要 export。没设置时会回落到 `maimai-net.cn`。

站长平台的验证码也是构建时注入的 meta，按需设置：

```bash
export VITE_PUBLIC_HOSTNAME=maimai-net.cn
export VITE_GOOGLE_VERIFICATION=xxxxxxxxxxxxxxxx   # Google Search Console 的 HTML 标记
export VITE_BAIDU_VERIFICATION=code-xxxxxxxxxx     # 百度搜索资源平台的 HTML 标签
```

### 两个爬虫入口

由 Node 服务动态输出，不是 `public/` 下的静态文件，所以 Nginx 不要单独拦这两个路径：

- `https://maimai-net.cn/robots.txt`
- `https://maimai-net.cn/sitemap.xml`

sitemap 包含首页、歌曲数据库、曲库、随机抽歌，以及六个分类页（`/songs?cat=…`）。`lastmod` 取曲库数据的更新日期，所以换 `maidata.json` 后重新构建即可自动更新。

### 提交到谷歌

1. Search Console 添加资源，用上面的 `VITE_GOOGLE_VERIFICATION` 走 HTML 标记验证。
2. 「站点地图」提交 `sitemap.xml`。
3. 用「网址检查」抓取 `/database` 确认渲染结果里能看到曲目列表。

### 提交到百度

1. 百度搜索资源平台添加站点，用 `VITE_BAIDU_VERIFICATION` 走 HTML 标签验证。
2. 「普通收录 → sitemap」提交 `sitemap.xml`。
3. `.cn` 域名没有 ICP 备案的话，百度的收录和排序会明显受影响，这一步比任何 meta 都重要。

### X（推特）卡片

`public/og.jpg` 必须是 **1200×630**：X 只有在图片接近 1.91:1 时才渲染大图卡片，方图会静默降级成小缩略图。改了品牌或文案后用脚本重新生成，它会保持尺寸和体积（约 120 KB，远低于抓取器 600 KB 的超时线）：

```bash
node scripts/make-og-card.mjs
```

发一条带链接的推文，或用 X 的 Post Inspector 抓一次即可验证。X 会缓存卡片，改完图之后需要它重新抓取才会更新。

### 上线后自查

`scripts/qa-seo.mjs` 会逐页断言标题唯一性、canonical、og / twitter 组、robots、JSON-LD、sitemap 与 og.jpg 尺寸，并用 Twitterbot、Googlebot、Baiduspider 的 UA 各抓一次确认拿到的是渲染后的 HTML：

```bash
node scripts/qa-seo.mjs https://maimai-net.cn
```

### 一个容易踩的坑

canonical 用的是 `VITE_PUBLIC_HOSTNAME` 这一个域名，所以务必保留上面 Nginx 里 `www` → 主域名的 301，否则两个域名会互相抢权重。

## 6. 以后更新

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
