# 多人同步观影互动平台 - 核心代码示例与 API 规格

## 1. 前端核心代码示例

### 1.1 Zustand 状态管理 - 房间状态

```typescript
// apps/web/src/stores/useRoomStore.ts
import {create} from 'zustand';
import {RoomStatus, RoomMember, Video} from 'shared/types';

interface RoomState {
  // 状态
  roomId: string | null;
  roomName: string;
  ownerId: string;
  members: RoomMember[];
  maxMembers: number;
  status: RoomStatus;
  currentVideo: Video | null;
  
  // 操作
  setRoom: (room: Partial<RoomState>) => void;
  addMember: (member: RoomMember) => void;
  removeMember: (memberId: string) => void;
  setCurrentVideo: (video: Video) => void;
  updateStatus: (status: RoomStatus) => void;
  clear: () => void;
}

export const useRoomStore = create<RoomState>((set) => ({
  roomId: null,
  roomName: '',
  ownerId: '',
  members: [],
  maxMembers: 10,
  status: 'waiting',
  currentVideo: null,
  
  setRoom: (room) => set((state) => ({...state, ...room})),
  addMember: (member) => set((state) => ({
    members: [...state.members, member],
    maxMembers: 10
  })),
  removeMember: (memberId) => set((state) => ({
    members: state.members.filter(m => m.id !== memberId)
  })),
  setCurrentVideo: (video) => set({currentVideo: video}),
  updateStatus: (status) => set({status}),
  clear: () => set({
    roomId: null, roomName: '', members: [], currentVideo: null, status: 'waiting'
  })
}));
```

### 1.2 视频同步 Hook

```typescript
// apps/web/src/hooks/useVideoSync.ts
import {useEffect, useRef, useState} from 'react';
import {useRoomStore} from '../stores/useRoomStore';

export function useVideoSync(videoRef: React.RefObject<HTMLVideoElement>) {
  const roomStore = useRoomStore();
  const [timeDrift, setTimeDrift] = useState(0);  // 与房主的时间差（毫秒）
  const syncTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  // 1. NTP 时间校准
  const calibrateTime = async () => {
    const clientTime = Date.now();
    const response = await fetch('/api/ntp-sync', {
      method: 'POST',
      body: JSON.stringify({clientTime})
    });
    const {serverTime} = await response.json();
    const latency = (Date.now() - clientTime) / 2;
    setTimeDrift(serverTime + latency - Date.now());
  };
  
  // 2. 检查播放时间同步
  const checkPlaybackSync = () => {
    if (!videoRef.current || !roomStore.roomId) return;
    
    // 房主执行的操作，忽略检查
    if (roomStore.ownerId === localStorage.getItem('userId')) return;
    
    const video = videoRef.current;
    // 期望播放时间 = 房主播放时间 + 本地增量
    // (这里简化，实际需要从服务端获取房主的播放时间)
    
    // 如果偏差过大（> 500ms），请求同步
    // await notifyPlaybackDeviation(video.currentTime * 1000);
  };
  
  useEffect(() => {
    calibrateTime();
    syncTimerRef.current = setInterval(calibrateTime, 10000);  // 每 10s 校准一次
    
    return () => {
      if (syncTimerRef.current) clearInterval(syncTimerRef.current);
    };
  }, []);
  
  return {timeDrift, checkPlaybackSync};
}
```

### 1.3 TRTC 集成 Hook

```typescript
// apps/web/src/hooks/useTRTC.ts
import {useEffect, useRef, useState} from 'react';
import {TRTCAdapter} from '../services/trtc/TRTCAdapter';

export function useTRTC() {
  const adapterRef = useRef<TRTCAdapter | null>(null);
  const [isJoined, setIsJoined] = useState(false);
  const [remoteStreams, setRemoteStreams] = useState<Map<string, any>>(new Map());
  const [localStream, setLocalStream] = useState<any>(null);
  
  const joinRoom = async (roomId: number, userId: string, userSig: string) => {
    try {
      if (!adapterRef.current) {
        adapterRef.current = new TRTCAdapter();
        await adapterRef.current.init({appId: parseInt(import.meta.env.VITE_TRTC_APP_ID)});
      }
      
      await adapterRef.current.enterRoom({roomId, userId, userSig, appId: parseInt(import.meta.env.VITE_TRTC_APP_ID)});
      const stream = await adapterRef.current.publish();
      setLocalStream(stream);
      setIsJoined(true);
    } catch (error) {
      console.error('加入 TRTC 房间失败:', error);
    }
  };
  
  const leaveRoom = async () => {
    try {
      if (adapterRef.current) {
        await adapterRef.current.leave();
        setIsJoined(false);
        setLocalStream(null);
      }
    } catch (error) {
      console.error('离开 TRTC 房间失败:', error);
    }
  };
  
  useEffect(() => {
    // 监听 TRTC 事件
    const handlePeerJoin = (event: any) => {
      console.log('用户进房:', event.userId);
    };
    
    const handleStreamAdded = (event: any) => {
      adapterRef.current?.subscribe(event.stream);
      setRemoteStreams(prev => new Map(prev).set(event.stream.getId(), event.stream));
    };
    
    const handleStreamRemoved = (event: any) => {
      setRemoteStreams(prev => {
        const newMap = new Map(prev);
        newMap.delete(event.stream.getId());
        return newMap;
      });
    };
    
    if (adapterRef.current) {
      adapterRef.current.on('peer-join', handlePeerJoin);
      adapterRef.current.on('stream-added', handleStreamAdded);
      adapterRef.current.on('stream-removed', handleStreamRemoved);
    }
    
    return () => {
      // 清理监听
    };
  }, []);
  
  return {
    joinRoom,
    leaveRoom,
    isJoined,
    localStream,
    remoteStreams
  };
}
```

---

## 2. 后端核心代码示例

### 2.1 房间服务

```typescript
// apps/api/src/services/RoomService.ts
import {Pool} from 'pg';
import {Redis} from 'ioredis';
import {Room, RoomMember} from '../models';
import {ValidationError, NotFoundError} from '../utils/errors';

export class RoomService {
  constructor(private db: Pool, private redis: Redis) {}
  
  // 创建房间
  async createRoom(data: {
    name: string;
    ownerId: string;
  }): Promise<Room> {
    const roomId = this.generateId();
    
    const result = await this.db.query(
      `INSERT INTO rooms (id, name, owner_id, status, current_members, max_members, created_at, updated_at)
       VALUES ($1, $2, $3, 'waiting', 1, 10, NOW(), NOW())
       RETURNING *`,
      [roomId, data.name, data.ownerId]
    );
    
    const room = result.rows[0];
    
    // 缓存到 Redis
    await this.redis.hset(`room:${roomId}`, {
      status: 'waiting',
      playbackTime: 0,
      isPlaying: false,
      lastSyncAt: Date.now()
    });
    
    // 房主加入成员列表
    await this.addMember(roomId, data.ownerId, 'owner');
    
    return room;
  }
  
  // 加入房间
  async joinRoom(roomId: string, userId: string): Promise<{
    room: Room;
    member: RoomMember;
  }> {
    // 1. 验证房间存在且未满
    const room = await this.getRoomById(roomId);
    if (!room) throw new NotFoundError('房间不存在');
    if (room.current_members >= room.max_members) {
      throw new ValidationError('房间已满');
    }
    
    // 2. 检查用户是否已在房间
    const existingMember = await this.db.query(
      `SELECT * FROM room_members WHERE room_id = $1 AND user_id = $2 AND left_at IS NULL`,
      [roomId, userId]
    );
    if (existingMember.rows.length > 0) {
      throw new ValidationError('用户已在房间');
    }
    
    // 3. 添加成员
    const member = await this.addMember(roomId, userId, 'member');
    
    // 4. 更新房间成员数
    await this.db.query(
      `UPDATE rooms SET current_members = current_members + 1, updated_at = NOW()
       WHERE id = $1`,
      [roomId]
    );
    
    // 5. 更新 Redis 成员列表
    await this.redis.sadd(`room:${roomId}:members`, userId);
    
    // 6. 广播"新用户加入"事件
    await this.broadcastEvent(roomId, {
      type: 'member_joined',
      userId,
      membersCount: room.current_members + 1
    });
    
    return {room, member};
  }
  
  // 离开房间
  async leaveRoom(roomId: string, userId: string): Promise<void> {
    await this.db.query(
      `UPDATE room_members SET left_at = NOW() WHERE room_id = $1 AND user_id = $2`,
      [roomId, userId]
    );
    
    await this.db.query(
      `UPDATE rooms SET current_members = GREATEST(current_members - 1, 0), updated_at = NOW()
       WHERE id = $1`,
      [roomId]
    );
    
    await this.redis.srem(`room:${roomId}:members`, userId);
    
    await this.broadcastEvent(roomId, {
      type: 'member_left',
      userId
    });
  }
  
  // 房主踢人
  async kickMember(roomId: string, memberId: string, operatorId: string): Promise<void> {
    const room = await this.getRoomById(roomId);
    if (room.owner_id !== operatorId) {
      throw new ValidationError('只有房主可以踢人');
    }
    
    const member = await this.db.query(
      `SELECT * FROM room_members WHERE id = $1`,
      [memberId]
    );
    
    if (member.rows.length === 0) throw new NotFoundError('成员不存在');
    
    const userId = member.rows[0].user_id;
    await this.leaveRoom(roomId, userId);
  }
  
  // 私有方法
  private async addMember(roomId: string, userId: string, role: 'owner' | 'member'): Promise<RoomMember> {
    const memberId = this.generateId();
    const result = await this.db.query(
      `INSERT INTO room_members (id, room_id, user_id, user_role, audio_enabled, video_enabled, joined_at)
       VALUES ($1, $2, $3, $4, true, true, NOW())
       RETURNING *`,
      [memberId, roomId, userId, role]
    );
    return result.rows[0];
  }
  
  private async getRoomById(roomId: string): Promise<Room> {
    const result = await this.db.query(
      `SELECT * FROM rooms WHERE id = $1 AND deleted_at IS NULL`,
      [roomId]
    );
    return result.rows[0] || null;
  }
  
  private async broadcastEvent(roomId: string, event: any): Promise<void> {
    // 使用 TIM 或 Redis Pub/Sub 广播事件
    await this.redis.publish(`room:${roomId}`, JSON.stringify(event));
  }
  
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

### 2.2 同步服务

```typescript
// apps/api/src/services/SyncService.ts
export class SyncService {
  constructor(private db: Pool, private redis: Redis) {}
  
  // 处理播放控制命令
  async handlePlaybackControl(roomId: string, command: {
    action: 'play' | 'pause' | 'seek';
    time: number;
    userId: string;
    nonce: string;
  }): Promise<void> {
    // 1. 验证操作者是房主
    const room = await this.getRoom(roomId);
    if (room.owner_id !== command.userId) {
      throw new ValidationError('只有房主可以控制播放');
    }
    
    // 2. 去重检查
    const isDuplicate = await this.redis.exists(`sync:nonce:${command.nonce}`);
    if (isDuplicate) return;
    
    // 3. 更新房间状态
    const now = Date.now();
    await this.redis.hset(`room:${roomId}`, {
      playbackTime: command.time,
      isPlaying: command.action !== 'pause',
      lastSyncAt: now,
      expectedSyncTime: now
    });
    
    // 4. 标记去重已处理
    await this.redis.setex(`sync:nonce:${command.nonce}`, 3600, '1');
    
    // 5. 广播到所有成员（通过 TIM 群消息）
    await this.broadcastSyncCommand(roomId, {
      type: 'playback_control',
      action: command.action,
      time: command.time,
      at: now,
      nonce: command.nonce
    });
  }
  
  // 处理同步应答
  async handleSyncAck(roomId: string, ack: {
    memberId: string;
    userId: string;
    time: number;
    networkLatency: number;
    nonce: string;
  }): Promise<void> {
    const deviation = Math.abs((await this.getPlaybackTime(roomId)) - ack.time);
    
    // 记录偏差指标
    await this.redis.lpush(
      `room:${roomId}:deviations`,
      JSON.stringify({userId: ack.userId, deviation, at: Date.now()})
    );
    await this.redis.ltrim(`room:${roomId}:deviations`, 0, 99);  // 只保留最近 100 条
    
    // 如果偏差过大，发出警告
    if (deviation > 1000) {
      console.warn(`[SyncWarn] 房间 ${roomId} 用户 ${ack.userId} 偏差 ${deviation}ms`);
    }
  }
  
  private async getPlaybackTime(roomId: string): Promise<number> {
    const state = await this.redis.hgetall(`room:${roomId}`);
    return parseInt(state.playbackTime) || 0;
  }
  
  private async getRoom(roomId: string): Promise<any> {
    // 从数据库获取
  }
  
  private async broadcastSyncCommand(roomId: string, command: any): Promise<void> {
    // 通过 TIM SDK 群发消息
  }
}
```

### 2.3 UserSig 生成

```typescript
// apps/api/src/utils/tencent.ts
import crypto from 'crypto';

export function generateUserSig(
  userId: string,
  appId: number,
  secretKey: string,
  expireTime: number = 86400
): string {
  const currentTime = Math.floor(Date.now() / 1000);
  const expireTimestamp = currentTime + expireTime;
  
  // TRTC/TIM UserSig 签名格式
  const sigContent = 
    `TLS.version=201\nTLS.appid=${appId}\nTLS.expire=${expireTimestamp}\nTLS.userid=${userId}`;
  
  const hmac = crypto.createHmac('sha1', secretKey);
  hmac.update(sigContent);
  const sig = hmac.digest('base64');
  
  const userSig = Buffer.from(
    `${sigContent}\nTLS.sig=${sig}`
  ).toString('base64');
  
  return userSig;
}

// API 路由
import {Router} from 'express';

const router = Router();

router.get('/auth/trtc-sig', authenticateToken, (req, res) => {
  try {
    const userSig = generateUserSig(
      req.user.id,
      parseInt(process.env.TRTC_APP_ID!),
      process.env.TRTC_SECRET_KEY!
    );
    
    res.json({
      appId: process.env.TRTC_APP_ID,
      userId: req.user.id,
      userSig,
      expireTime: 86400
    });
  } catch (error) {
    res.status(500).json({error: error.message});
  }
});
```

---

## 3. 完整 API 规格

### 3.1 认证接口

```
POST /api/auth/login
请求: {email, password}
响应: {token: "jwt...", userId, username}
状态码: 200 / 401

POST /api/auth/logout
响应: {message: "success"}
状态码: 204
```

### 3.2 房间接口

```
POST /api/rooms
请求: {name: "周末电影之夜", description: "看科幻片"}
响应: {id, name, ownerId, status: "waiting", members: [], syncState}
状态码: 201

GET /api/rooms/:roomId
响应: {id, name, members, currentVideo, syncState}
状态码: 200

GET /api/rooms?page=1&limit=10&status=waiting
响应: {data: [...], pagination: {page, limit, total}}
状态码: 200

POST /api/rooms/:roomId/join
请求: {userId}
响应: {roomId, memberId, syncState}
状态码: 200

POST /api/rooms/:roomId/leave
请求: {userId}
状态码: 204

POST /api/rooms/:roomId/kick
请求: {memberId}
响应: (房主操作)
状态码: 204

DELETE /api/rooms/:roomId
状态码: 204
```

### 3.3 同步协议接口

```
POST /api/rooms/:roomId/sync/playback-control
请求: {action: "play|pause|seek", time: 30000, nonce: "sync_001"}
响应: {success: true}
状态码: 200

POST /api/rooms/:roomId/sync/ack
请求: {nonce, time, networkLatency}
响应: {success: true}
状态码: 200

GET /api/ntp-sync
请求: {clientTime: 1623052000000}
响应: {serverTime: 1623052001234, responseTime: 1623052001235}
状态码: 200
```

### 3.4 认证令牌接口

```
GET /api/auth/trtc-sig
响应: {appId, userId, userSig, expireTime: 86400}
状态码: 200

GET /api/auth/tim-sig
响应: {appId, userId, userSig, expireTime: 86400}
状态码: 200
```

---

## 4. 数据库初始化脚本

```sql
-- apps/api/src/db/migrations/001_init.sql

CREATE TABLE users (
  id VARCHAR(50) PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(100),
  avatar VARCHAR(255),
  role VARCHAR(20) DEFAULT 'user',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE rooms (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  owner_id VARCHAR(50) NOT NULL REFERENCES users(id),
  status VARCHAR(20) DEFAULT 'waiting',
  current_members INT DEFAULT 0,
  max_members INT DEFAULT 10,
  video_id VARCHAR(50),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  deleted_at TIMESTAMP
);

CREATE TABLE room_members (
  id VARCHAR(50) PRIMARY KEY,
  room_id VARCHAR(50) NOT NULL REFERENCES rooms(id),
  user_id VARCHAR(50) NOT NULL REFERENCES users(id),
  user_role VARCHAR(20) DEFAULT 'member',
  audio_enabled BOOLEAN DEFAULT true,
  video_enabled BOOLEAN DEFAULT true,
  stream_id VARCHAR(100),
  joined_at TIMESTAMP DEFAULT NOW(),
  left_at TIMESTAMP,
  UNIQUE(room_id, user_id)
);

CREATE TABLE videos (
  id VARCHAR(50) PRIMARY KEY,
  room_id VARCHAR(50) REFERENCES rooms(id),
  uploaded_by VARCHAR(50) NOT NULL REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  duration INT,
  format VARCHAR(20),
  file_size BIGINT,
  poster VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_rooms_owner_id ON rooms(owner_id);
CREATE INDEX idx_rooms_status ON rooms(status);
CREATE INDEX idx_room_members_room_id ON room_members(room_id);
CREATE INDEX idx_videos_room_id ON videos(room_id);
```

---

## 5. 部署配置

### 5.1 Vercel 前端部署（vercel.json）

```json
{
  "buildCommand": "pnpm install && pnpm run build:web",
  "outputDirectory": "apps/web/dist",
  "env": {
    "VITE_API_BASE_URL": "https://api.example.com",
    "VITE_TRTC_APP_ID": "@trtc_app_id",
    "VITE_TIM_APP_ID": "@tim_app_id"
  }
}
```

### 5.2 腾讯云 SCF 后端部署（serverless.yml）

```yaml
service: private-screening-api
provider:
  name: tencentcloud
  runtime: nodejs14
  region: ap-shanghai
  memorySize: 512
  timeout: 60
  environment:
    NODE_ENV: production
    DATABASE_URL: ${env:DATABASE_URL}
    REDIS_URL: ${env:REDIS_URL}

functions:
  api:
    handler: apps/api/dist/index.handler
    events:
      - http:
          path: /api/{proxy+}
          method: ANY
    environment:
      TRTC_APP_ID: ${env:TRTC_APP_ID}
      TRTC_SECRET_KEY: ${env:TRTC_SECRET_KEY}
      TIM_APP_ID: ${env:TIM_APP_ID}
      TIM_SECRET_KEY: ${env:TIM_SECRET_KEY}
```

---

**END OF PART 2**

