# 多人同步观影互动平台 - MVP 技术实施方案

**项目名称**：PrivateScreening（私密微影院）  
**版本**：1.0 | **日期**：2026-06-07 | **周期**：4 周（20 工作日）

---

## 1. 项目目录结构

### 前后端分离 Monorepo 架构

```
private-screening-platform/
├── apps/
│   ├── web/                    # React 前端
│   │   ├── src/
│   │   │   ├── pages/          # Home, CreateRoom, Watch, VideoUpload
│   │   │   ├── components/     # RoomHeader, VideoPlayer, RTCControls, ChatPanel
│   │   │   ├── hooks/          # useRoom, useVideoSync, useTRTC, useTIM
│   │   │   ├── services/       # api/, trtc/, tim/, utils/
│   │   │   ├── stores/         # Zustand: useRoomStore, useVideoStore, useUserStore, useChatStore
│   │   │   ├── types/          # 数据模型定义
│   │   │   └── utils/          # format, time, ntp, logger
│   │   ├── .env.example
│   │   └── vite.config.ts
│   │
│   └── api/                    # Node.js 后端
│       ├── src/
│       │   ├── routes/         # rooms, videos, users, auth, sync
│       │   ├── controllers/    # 业务逻辑
│       │   ├── services/       # RoomService, VideoService, TencentService
│       │   ├── middleware/     # auth, errorHandler, rateLimit
│       │   ├── models/         # Room, User, RoomMember, Video
│       │   ├── db/             # PostgreSQL, Redis 连接
│       │   └── utils/          # logger, jwt, tencent
│       ├── .env.example
│       └── package.json
│
├── packages/shared/            # 共享类型定义
│   ├── src/types/
│   │   ├── room.ts, user.ts, video.ts, sync.ts, api.ts
│   ├── src/constants/
│   │   ├── enums.ts, messages.ts
│   └── package.json
│
└── pnpm-workspace.yaml
```

### 环境变量配置

**前端 (.env.example)**
```bash
VITE_API_BASE_URL=http://localhost:3000/api
VITE_TRTC_APP_ID=YOUR_TRTC_APP_ID
VITE_TIM_APP_ID=YOUR_TIM_APP_ID
VITE_ENABLE_DEBUG=false
```

**后端 (.env.example)**
```bash
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:pass@localhost:5432/private_screening
REDIS_URL=redis://localhost:6379/0
TENCENT_SECRET_ID=YOUR_SECRET_ID
TENCENT_SECRET_KEY=YOUR_SECRET_KEY
TRTC_APP_ID=YOUR_TRTC_APP_ID
TRTC_SECRET_KEY=YOUR_TRTC_SECRET_KEY
TIM_APP_ID=YOUR_TIM_APP_ID
TIM_SECRET_KEY=YOUR_TIM_SECRET_KEY
JWT_SECRET=your-jwt-secret-key
JWT_EXPIRY=7d
```

---

## 2. 核心模块详细设计

### 2.1 房间管理模块

**数据模型**：
```typescript
// Room 表
interface Room {
  id: string;                  // UUID
  name: string;                // 房间名（1-50字）
  ownerId: string;             // 房主 ID
  status: 'waiting'|'playing'|'paused'|'ended';
  maxMembers: number;          // 最多10人
  currentMembers: number;
  videoId?: string;            // 当前视频
  syncState: {
    playbackTime: number;      // 毫秒
    isPlaying: boolean;
    lastSyncAt: number;        // 时间戳
  };
  createdAt: Date;
  updatedAt: Date;
}

// User 表
interface User {
  id: string;
  username: string;
  email?: string;
  avatar?: string;
  createdAt: Date;
}

// RoomMember 表
interface RoomMember {
  id: string;
  roomId: string;
  userId: string;
  userRole: 'owner'|'member';  // 身份
  audioEnabled: boolean;
  videoEnabled: boolean;
  streamId?: string;           // TRTC 流 ID
  joinedAt: Date;
}

// Video 表
interface Video {
  id: string;
  roomId: string;
  uploadedBy: string;
  title: string;
  url: string;                 // COS/CDN URL
  duration: number;            // 秒
  format: string;              // mp4, webm, etc
  createdAt: Date;
}
```

**房间状态机**：
```
waiting → playing → paused → waiting
  ↓                  ↓
  └─────→ ended ←────┘
```

**Redis 缓存（关键设计）**：
```
room:{roomId}              Hash  → 房间实时状态（TTL: 24h）
room:{roomId}:members      Set   → 房间成员 ID（TTL: 30m）
room:{roomId}:messages     Stream → 消息记录（TTL: 1h）
room:{roomId}:sync_queue   List  → 待发送同步命令（自动清理）
user:{userId}:current_room String → 当前所在房间（TTL: 30m）
user:{userId}:online       String → 在线状态（TTL: 15m）
```

**API 设计**：
```
POST   /api/rooms                    # 创建房间
GET    /api/rooms/:roomId           # 获取房间详情
GET    /api/rooms?page=1&limit=10   # 房间列表
POST   /api/rooms/:roomId/join      # 加入房间
POST   /api/rooms/:roomId/leave     # 离开房间
POST   /api/rooms/:roomId/kick      # 房主踢人
DELETE /api/rooms/:roomId           # 删除房间
GET    /api/rooms/:roomId/trtc-token # 获取 TRTC 参数
```

---

### 2.2 视频同步机制（核心设计）

**同步协议（JSON 格式）**：

```json
{
  "type": "playback_control",
  "action": "play|pause|seek",
  "time": 30000,              // 毫秒
  "at": 1623052123456,        // 发送时间戳
  "nonce": "sync_001",        // 去重 ID
  "roomId": "room_abc123"
}
```

**客户端 NTP 时间校准**：
```javascript
class NTPSynchronizer {
  async calibrate() {
    const t1 = Date.now();
    const {serverTime, responseTime} = await fetch('/api/ntp-sync');
    const t4 = Date.now();
    
    const roundTrip = t4 - t1;
    const serverEstimate = serverTime + roundTrip / 2;
    this.offset = serverEstimate - t4;  // 本地时间差
  }
  
  getNowSync() {
    return Date.now() + this.offset;   // 同步到服务器时间
  }
}
```

**成员侧同步算法**：
```
1. 接收播放控制消息 → 立即执行（play/pause/seek）
2. 计算偏差：expected = lastSyncTime + (now - lastSyncAt)
           actual = videoPlayer.currentTime
3. 如果 |deviation| > 500ms → 发送同步应答（SyncAck）
4. 定期校准：每 10s 校准一次本地时间
```

**异常处理**：
- 网络抖动：检测延迟 > 1000ms → 降低同步频率
- 断线重连：获取房间状态 → 计算应播放位置 → seek
- 房主离线：暂停全体 → 显示提示 → 60s 超时自动退出

---

### 2.3 RTC 集成模块

**TRTC 初始化流程**：
```typescript
class TRTCAdapter {
  async init(config) {
    this.client = TRTC.createClient({mode: 'rtc', codec: 'h264'});
    this.setupEventListeners();  // 监听 peer-join, stream-added 等
  }
  
  async enterRoom({roomId, userId, userSig, appId}) {
    await this.client.join({appId, roomId, userId, userSig});
  }
  
  async publish() {
    this.localStream = TRTC.createStream({audio: true, video: true});
    await this.localStream.initialize();
    await this.client.publish(this.localStream);
  }
  
  async subscribe(remoteStream) {
    await this.client.subscribe(remoteStream);  // 拉流
  }
  
  muteAudio() { this.localStream.muteAudio(); }
  unmuteAudio() { this.localStream.unmuteAudio(); }
  // muteVideo, unmuteVideo ...
}
```

**事件监听**：
```
peer-join → 用户进房
stream-added → 远程流到达 → 订阅
stream-removed → 流移除 → 清理
connection-state-changed → 连接状态变化
error → 错误处理
```

**适配层接口（便于未来替换）**：
```typescript
interface RTCAdapter {
  init(config): Promise<void>;
  joinRoom(opts): Promise<void>;
  publishLocalStream(constraints): Promise<LocalStream>;
  subscribeRemoteStream(userId, stream): Promise<void>;
  muteAudio/unmuteAudio/muteVideo/unmuteVideo(): void;
  on(event, callback): void;
}
```

---

### 2.4 IM 消息系统

**TIM 集成**：
```typescript
class TimAdapter {
  async init({appId, userId, userSig}) {
    this.tim = TIM.create({appId});
    await this.tim.login({userId, userSig});
    this.setupEventListeners();
  }
  
  async sendGroupMessage(roomId, text) {
    const message = this.tim.createTextMessage({
      to: roomId,
      conversationType: TIM.TYPES.CONV_GROUP,
      payload: {text}
    });
    await this.tim.sendMessage(message);
  }
  
  setupEventListeners() {
    this.tim.on(TIM.EVENT.MESSAGE_RECEIVED, (event) => {
      for (let msg of event.data) {
        this.handleMessage(msg);  // 转发到 Zustand store
      }
    });
  }
}
```

---

## 3. 腾讯云 SDK 集成步骤

### 3.1 npm 安装

```bash
# 前端
npm install trtc-js-sdk tim-js-sdk cos-js-sdk-v5

# 后端
npm install tencentcloud-sdk-nodejs @tencentcloud/cos-nodejs-sdk
```

### 3.2 UserSig 生成（后端）

```typescript
// apps/api/src/utils/jwt.ts
import crypto from 'crypto';

export function generateUserSig(
  userId: string,
  appId: number,
  secretKey: string,
  expireTime: number = 86400
): string {
  const currentTime = Math.floor(Date.now() / 1000);
  const expireTimestamp = currentTime + expireTime;
  
  const sigContent = 
    `TLS.version=201\nTLS.appid=${appId}\nTLS.expire=${expireTimestamp}\nTLS.userid=${userId}`;
  
  const hmac = crypto.createHmac('sha1', secretKey);
  hmac.update(sigContent);
  const sig = hmac.digest('base64');
  
  const userSig = Buffer.from(`${sigContent}\nTLS.sig=${sig}`).toString('base64');
  return userSig;
}

// API 端点
router.get('/auth/trtc-sig', authenticateToken, (req, res) => {
  const userSig = generateUserSig(
    req.user.id,
    parseInt(process.env.TRTC_APP_ID),
    process.env.TRTC_SECRET_KEY
  );
  res.json({appId: process.env.TRTC_APP_ID, userId: req.user.id, userSig});
});
```

### 3.3 前端初始化

```typescript
// apps/web/src/main.tsx
import {initTencentSDKs} from './services/tencent';

async function setupApp() {
  const {trtcAdapter, timAdapter} = await initTencentSDKs();
  // 保存到全局状态或服务容器
}
```

### 3.4 错误处理模板

```typescript
try {
  await trtcAdapter.enterRoom({roomId, userId, userSig, appId});
} catch (error) {
  if (error.code === -1) {
    // 进房失败，房间已满
    showNotification('房间人数已满');
  } else if (error.code === -2) {
    // UserSig 过期
    userSig = await refreshUserSig();
    await trtcAdapter.enterRoom({roomId, userId, userSig, appId});
  }
}
```

---

## 4. 开发任务分解表

### 第 1 周：环境搭建 + 基础架构（5 天）

| 任务 | 负责 | 工时 | 依赖 | 验收 |
|------|------|------|------|------|
| 创建 monorepo 项目，配置 pnpm + Vite + TS | 全栈 | 6h | 无 | npm install 正常 |
| 数据库迁移脚本（Room/User/RoomMember/Video 表） | 后端 | 4h | 无 | psql 执行成功 |
| Express 框架搭建 + 中间件配置（auth/cors/logger） | 后端 | 6h | 无 | GET /api/health 200 |
| 前端路由搭建（Home/CreateRoom/Watch 等页面骨架） | 前端 | 4h | 无 | 页面导航正常 |
| Zustand 状态管理框架搭建 | 前端 | 4h | 无 | store import 正常 |
| 共享类型定义包 + 构建配置 | 全栈 | 3h | 无 | import from 'shared' 正常 |

### 第 2 周：核心业务逻辑（5 天）

| 任务 | 负责 | 工时 | 依赖 | 验收 |
|------|------|------|------|------|
| 房间 CRUD API 实现 + 数据库操作 | 后端 | 8h | 任务1、2 | Postman 测试通过 |
| Redis 缓存集成（房间状态、成员列表） | 后端 | 6h | 任务1、2 | redis-cli 查看 key |
| JWT 认证 + UserSig 生成接口 | 后端 | 5h | 任务1 | 获取 token 正常 |
| 同步协议服务实现（播放控制信令） | 后端 | 8h | 任务1 | 日志输出同步命令 |
| 前端房间列表页面 + API 调用 | 前端 | 6h | 任务1 | 页面显示房间列表 |
| 前端加入房间逻辑 + 成员列表更新 | 前端 | 6h | 任务1 | store 更新正常 |

### 第 3 周：实时通信集成（5 天）

| 任务 | 负责 | 工时 | 依赖 | 验收 |
|------|------|------|------|------|
| TRTC SDK 集成 + 初始化 | 前端 | 6h | 任务2 | console 无 SDK 错误 |
| TIM SDK 集成 + 消息收发 | 前端 | 6h | 任务2 | 聊天消息显示正常 |
| 视频播放器集成（TCPlayer）| 前端 | 5h | 无 | 本地视频播放正常 |
| NTP 时间校准实现 | 前端 | 5h | 无 | 时间偏差 < 100ms |
| 视频同步算法实现（房主端） | 前端 | 6h | 任务3 | 控制播放无延迟 |
| 视频同步算法实现（成员端） | 前端 | 6h | 任务3 | 跟随房主 < 500ms |

### 第 4 周：测试 + 优化 + 上线准备（5 天）

| 任务 | 负责 | 工时 | 依赖 | 验收 |
|------|------|------|------|------|
| 单元测试编写（房间服务、同步服务） | 后端 | 6h | 任务2 | jest 通过率 > 80% |
| E2E 测试：10 人房间同步测试 | 全栈 | 8h | 所有 | 偏差记录 < 300ms |
| 性能测试：并发房间创建 + 消息吞吐 | 后端 | 4h | 任务2 | 1000 req/s 无异常 |
| 安全审计：XSS/CSRF/SQL 注入检查 | 全栈 | 4h | 所有 | 无安全漏洞 |
| Vercel 部署前端 + SCF 部署后端 | 全栈 | 6h | 所有 | 生产 URL 可访问 |
| 灾备方案文档 + 监控告警配置 | 运维 | 4h | 所有 | 告警规则配置完成 |

---

## 5. 关键技术决策记录

### 5.1 为什么选择 IM 信令而非 RTC DataChannel？

| 指标 | IM（TIM） | DataChannel |
|------|----------|------------|
| **通信延迟** | 100-500ms | < 100ms |
| **可靠性** | 有消息队列/重试 | 依赖网络，丢包高 |
| **可扩展性** | 支持 1000+ 人 | 点对点，P2P 困难 |
| **服务端参与** | 完全由服务端转发 | 端到端加密，服务端无感知 |
| **存储/历史** | 支持消息存档 | 无原生支持 |
| **成本** | 按消息数计费（低成本） | 无额外成本 |
| **MVP 适用性** | ⭐⭐⭐⭐⭐ | ⭐⭐ |

**结论**：MVP 需要中心化的房间管理和同步控制，IM 信令更合适。未来可增加 DataChannel 作为 IM 备用通道。

---

### 5.2 Serverless 部署对 WebSocket 的限制及解决方案

**问题**：Vercel Serverless Functions 不支持 WebSocket 长连接。

**解决方案分层**：

```
层级 1（推荐）：使用 TIM SDK 的信令通道
  - TIM 已内置 WebSocket 连接管理
  - 服务端无需维护长连接
  - 腾讯云负责消息可靠投递

层级 2：Redis Pub/Sub + 轮询
  - 后端房间状态存储在 Redis
  - 前端每 2s 轮询获取状态变化
  - 成本：轮询请求增加，但延迟 < 2s 可接受

层级 3：AWS SQS/腾讯云消息队列
  - 异步消息队列
  - Lambda/SCF 从队列消费事件
  - 触发房间状态更新

推荐架构：
  同步信令 → TIM (99%)
  备用通道 → Redis Pub/Sub (1% 故障场景)
  定时拉取 → 房间状态 API (fallback)
```

**实现示例**：

```typescript
// 前端：建立 TIM 连接 + 定期拉取房间状态
setInterval(async () => {
  const latestState = await fetchRoomState(roomId);
  if (latestState.playbackTime > lastKnownTime + 1000) {
    // 状态有重大变化，更新本地状态
    updatePlaybackTime(latestState.playbackTime);
  }
}, 2000);

// 后端：房间状态写入 Redis
redisClient.hset(`room:${roomId}`, {
  playbackTime: 30000,
  isPlaying: true,
  lastSyncAt: Date.now()
});
```

---

### 5.3 前端状态管理方案（推荐 Zustand）

**对比**：

| 方案 | 学习曲线 | 性能 | 包大小 | MVP 适用 |
|------|---------|------|--------|---------|
| Zustand | ⭐ | ⭐⭐⭐⭐⭐ | 2.9KB | ⭐⭐⭐⭐⭐ |
| Redux Toolkit | ⭐⭐⭐ | ⭐⭐⭐⭐ | 20KB | ⭐⭐⭐ |
| Recoil | ⭐⭐ | ⭐⭐⭐⭐⭐ | 15KB | ⭐⭐ |
| MobX | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | 10KB | ⭐⭐⭐ |

**Zustand 推荐用法**：

```typescript
// stores/useRoomStore.ts
import {create} from 'zustand';

export const useRoomStore = create((set) => ({
  roomId: null,
  roomName: '',
  members: [],
  status: 'waiting',
  
  setRoom: (room) => set({roomId: room.id, roomName: room.name}),
  addMember: (member) => set((state) => ({
    members: [...state.members, member]
  })),
  updateStatus: (newStatus) => set({status: newStatus})
}));

// 组件中使用
function RoomHeader() {
  const {roomName, members} = useRoomStore();
  return <header>{roomName} - {members.length} 人</header>;
}
```

---

## 6. 质量保障方案

### 单元测试（Jest）
```bash
# 后端测试覆盖率目标 > 80%
npm run test:backend

# 测试文件位置：apps/api/src/**/__tests__/*.spec.ts
```

### E2E 测试（Playwright）
```bash
# 测试场景：
# 1. 创建房间 → 加入房间 → 开始观影 → 同步检查 → 离开房间
# 2. 10 人并发加入 → 播放控制 → 消息收发

npm run test:e2e
```

### 性能基准
```
- 房间创建延迟 < 200ms
- 播放控制同步 < 500ms
- 消息发送到显示 < 1000ms
- 支持 10 个并发房间
- 每个房间最多 10 人
```

---

## 7. 上线清单

- [ ] 所有任务完成 + 测试通过
- [ ] 数据库备份方案完成
- [ ] 监控告警规则配置（错误率、延迟、CPU）
- [ ] 日志收集配置（ELK 或腾讯 CLS）
- [ ] HTTPS 证书配置
- [ ] 域名 DNS 配置
- [ ] 速率限制规则配置
- [ ] 用户反馈渠道建立
- [ ] 灾备切换文档完成
- [ ] 团队培训完成

---

**更新历史**：
| 版本 | 日期 | 描述 |
|------|------|------|
| 1.0 | 2026-06-07 | 初始版本 |

