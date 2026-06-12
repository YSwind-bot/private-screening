# 部署指南

## 前端部署（Vercel）

### 方式一：通过 Vercel CLI

1. 安装 Vercel CLI：
   ```bash
   npm i -g vercel
   ```

2. 在项目根目录登录并部署：
   ```bash
   vercel login
   vercel --prod
   ```

3. 在 Vercel Dashboard 中配置环境变量：
   - `VITE_API_BASE_URL`：后端 API 地址（如 https://api.your-domain.com）
   - `VITE_TRTC_APP_ID`：腾讯云 TRTC SDKAppID
   - `VITE_TIM_APP_ID`：腾讯云 TIM SDKAppID

### 方式二：通过 GitHub 集成

1. 将代码推送到 GitHub
2. 在 Vercel Dashboard 导入项目
3. 设置：
   - Root Directory: `./`（项目根目录）
   - Build Command: `cd apps/web && pnpm run build`
   - Output Directory: `apps/web/dist`
   - Install Command: `pnpm install`
4. 配置环境变量（同上）
5. 部署

### 注意事项
- Vercel 自动支持 SPA 路由（已配置 rewrites）
- 构建时 Vite 会将 VITE_ 前缀的环境变量注入到前端代码中
- 确保 API 后端已部署并配置正确的 CORS 允许域名

## 后端部署

### 方式一：Vercel Serverless Functions

1. 进入后端目录：
   ```bash
   cd apps/api
   ```

2. 部署：
   ```bash
   vercel --prod
   ```

3. 在 Vercel Dashboard 配置环境变量：
   - `DATABASE_URL`：PostgreSQL 连接字符串
   - `REDIS_URL`：Redis 连接字符串
   - `TRTC_APP_ID`、`TRTC_SECRET_KEY`
   - `TIM_APP_ID`、`TIM_SECRET_KEY`
   - `JWT_SECRET`

### 方式二：腾讯云 SCF（推荐国内部署）

1. 安装 Serverless Framework：
   ```bash
   npm i -g serverless
   ```

2. 登录腾讯云：
   ```bash
   serverless login
   ```

3. 配置环境变量（创建 .env 文件或在腾讯云控制台配置）

4. 部署：
   ```bash
   cd apps/api
   serverless deploy
   ```

5. 部署完成后会返回 API 网关地址，将该地址配置为前端的 `VITE_API_BASE_URL`

### 数据库部署

#### PostgreSQL
- 推荐使用 [Neon](https://neon.tech)（免费额度）或腾讯云 TDSQL-C
- 部署后执行迁移：`psql $DATABASE_URL < apps/api/src/db/migrations/001_init.sql`

#### Redis
- 推荐使用 [Upstash](https://upstash.com)（Serverless Redis，免费额度）或腾讯云 Redis
- 获取连接字符串填入 `REDIS_URL`

### CORS 配置

部署完成后，确保后端的 CORS 配置允许前端域名：
- 前端 Vercel 域名：`https://your-app.vercel.app`
- 自定义域名（如有）

需要在 `apps/api/src/app.ts` 中更新 cors 配置的 origin 白名单。
