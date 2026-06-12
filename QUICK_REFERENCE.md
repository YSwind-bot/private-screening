# PrivateScreening MVP - 快速参考卡片

## 一页纸总结

**项目**：10 人同步观影平台 | **周期**：4 周 | **技术**：React 18 + Node.js + TRTC + TIM

### 核心指标

| 指标 | 目标 |
|------|------|
| 同步延迟 | < 500ms |
| 房间容量 | 10 人 |
| API 响应 | < 200ms |
| 消息延迟 | < 1s |
| 时间偏差 | < 100ms (NTP) |

### 4 周任务计划

| 周次 | 主题 | 任务数 | 关键交付 |
|------|------|--------|---------|
| W1 | 基础架构 | 6 | monorepo + DB + 中间件 |
| W2 | 业务逻辑 | 6 | 房间管理 + Redis + JWT |
| W3 | 实时通信 | 6 | TRTC + TIM + 同步算法 |
| W4 | 测试上线 | 6 | E2E 测试 + Vercel/SCF 部署 |

### 技术栈速查

```
前端：React 18 + Vite + TS + Zustand
后端：Node.js + Express + PostgreSQL + Redis
通信：TRTC (音视频) + TIM (消息) + NTP (时钟)
部署：Vercel (前端) + SCF (后端)
```

### 文件结构速查（8 个关键目录）

```
apps/web/src/
  ├─ pages/        → 页面级组件 (Home, Watch, Upload)
  ├─ components/   → 可复用组件 (Player, RTCControls, Chat)
  ├─ hooks/        → 业务逻辑 Hook (useVideoSync, useTRTC)
  ├─ stores/       → Zustand 全局状态 (useRoomStore, useVideoStore)
  ├─ services/     → API 调用 + SDK 适配
  ├─ types/        → TS 类型定义
  └─ utils/        → 工具函数 (ntp, logger, time)

apps/api/src/
  ├─ routes/       → API 路由定义
  ├─ controllers/  → 请求处理
  ├─ services/     → 业务逻辑 (RoomService, SyncService)
  ├─ models/       → 数据模型
  ├─ db/           → 数据库 + 迁移脚本
  ├─ middleware/   → auth, errorHandler, rateLimit
  └─ utils/        → jwt, tencent, logger
```

### API 速查（9 个端点）

```bash
# 房间管理
POST   /api/rooms                  # 创建房间
GET    /api/rooms/:id              # 获取房间
POST   /api/rooms/:id/join         # 加入房间
POST   /api/rooms/:id/leave        # 离开房间
POST   /api/rooms/:id/kick         # 踢人（房主）
DELETE /api/rooms/:id              # 删除房间

# 同步信令
POST   /api/rooms/:id/sync/playback-control  # 播放控制
POST   /api/rooms/:id/sync/ack               # 同步应答
GET    /api/ntp-sync                        # NTP 时间校准

# 认证
GET    /api/auth/trtc-sig          # TRTC UserSig
GET    /api/auth/tim-sig           # TIM UserSig
```

### 数据库表速查（4 张表）

```sql
users           → 用户（id, username, email, avatar）
rooms           → 房间（id, name, owner_id, status, video_id）
room_members    → 成员（room_id, user_id, audio_enabled, video_enabled）
videos          → 视频（id, room_id, title, url, duration）
```

### 状态管理速查（4 个 Store）

```typescript
useRoomStore   → roomId, roomName, members, status
useVideoStore  → playbackTime, isPlaying, syncState, lastSyncAt
useUserStore   → currentUserId, username, settings
useChatStore   → messages[], hasUnread
```

### 同步流程（5 步）

```
1. NTP 校准  → 客户端时间同步到服务器
2. 房主控制  → 播放/暂停/拖拽 → 发送 playback_control 消息
3. 成员接收  → 订阅消息 → 执行本地播放控制
4. 应答确认  → 成员发送 sync_ack（包含实际播放时间）
5. 偏差检查  → 房主监听应答 → 如果偏差过大记录警告
```

### TRTC 集成速查（5 步）

```
1. 获取 UserSig  → GET /api/auth/trtc-sig
2. 初始化客户端  → TRTC.createClient({mode: 'rtc'})
3. 进房           → client.join({appId, roomId, userId, userSig})
4. 发布本地流    → localStream.initialize() + client.publish()
5. 订阅远程流    → client.on('stream-added', ...) + client.subscribe()
```

### TIM 集成速查（4 步）

```
1. 获取 UserSig      → GET /api/auth/tim-sig
2. 创建客户端        → TIM.create({appId})
3. 登录              → tim.login({userId, userSig})
4. 发送群消息        → tim.sendMessage(message)
5. 监听消息          → tim.on(TIM.EVENT.MESSAGE_RECEIVED, ...)
```

### 故障排查速查（3 个常见问题）

| 症状 | 排查 | 解决 |
|------|------|------|
| 同步偏差 > 1s | 检查延迟、FPS、NTP | 重新校准、刷新页面 |
| TRTC 进房失败 | 检查 UserSig、权限 | 刷新 token、检查防火墙 |
| 消息未送达 | 检查 TIM 连接状态 | 重新登录、检查群组 |

### 部署速查（3 步）

```bash
# 本地开发
pnpm install && pnpm run dev

# 前端部署
vercel deploy apps/web

# 后端部署
serverless deploy
```

### 环境变量速查（8 个必需）

```bash
VITE_TRTC_APP_ID         # TRTC App ID
TRTC_SECRET_KEY          # TRTC 密钥
VITE_TIM_APP_ID          # TIM App ID
TIM_SECRET_KEY           # TIM 密钥
DATABASE_URL             # PostgreSQL 连接
REDIS_URL                # Redis 连接
JWT_SECRET               # JWT 密钥
VITE_API_BASE_URL        # 后端 API 地址
```

### Redis 缓存键速查（6 个关键 key）

```
room:{roomId}              → 房间实时状态
room:{roomId}:members      → 房间成员集合
room:{roomId}:messages     → 消息流
room:{roomId}:sync_queue   → 待发送同步命令
user:{userId}:current_room → 用户当前房间
user:{userId}:online       → 用户在线状态
```

### 监控告警阈值

```
API 响应时间     > 500ms   → 告警
错误率           > 1%      → 告警
同步偏差         > 1000ms  → 记录
房间创建延迟     > 300ms   → 记录
消息队列堆积     > 1000    → 告警
```

---

## 最常用命令

```bash
# 开发
pnpm run dev              # 同时启动前后端

# 测试
pnpm run test             # 运行单元测试
pnpm run test:e2e         # 运行 E2E 测试

# 构建
pnpm run build            # 构建前后端

# 部署
pnpm run deploy:web       # 部署前端到 Vercel
pnpm run deploy:api       # 部署后端到 SCF

# 数据库
npm run db:migrate        # 执行迁移脚本
npm run db:seed           # 初始化测试数据
```

---

## 常见问题（5 问 5 答）

**Q1: 为何 MVP 只支持 10 人？**
A: 视频墙展示、互动体验的考虑。TRTC 本身支持 300 人，扩展到 50 人只需调整 UI。

**Q2: 播放延迟 500ms 是否可以优化到更低？**
A: 浏览器 videoElement.currentTime 精度限制在 ~200ms，加网络 RTT ~200ms，难以突破 300ms。

**Q3: 房主掉线怎么办？**
A: MVP 暂停全体 60s，房主重连成功自动恢复；超时则关闭房间。版本 1.1 支持副房主接管。

**Q4: 前端应该用 Redux 还是 Zustand？**
A: MVP 用 Zustand（代码简洁），日后复杂了再迁移到 Redux。

**Q5: Serverless 部署是否会有冷启动问题？**
A: 冷启动 3-5s。实际使用中频繁调用（预热 1h），冷启动问题不大。

---

**文档位置**：/Users/jianhaoye/Downloads/AI/link/  
**包含文件**：README.md + MVP实施方案_Part1/2/3.md + QUICK_REFERENCE.md

