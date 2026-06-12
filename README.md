# 多人同步观影互动平台（PrivateScreening）- MVP 技术实施方案

## 项目概述

这是一份完整的技术实施方案，用于指导团队从零开始构建一个支持最多 10 人的多人同步观影互动平台。该方案包含架构设计、代码示例、API 规格、故障处理等完整内容。

**项目规模**：4 周（20 工作日）  
**目标人数**：最多 10 人/房间  
**技术栈**：React 18 + Node.js + PostgreSQL + Redis + 腾讯云 TRTC/TIM

---

## 文档导航

### Part 1 - 项目总体设计（MVP实施方案_Part1.md）

包含内容：

1. **项目目录结构** - Monorepo 前后端分离架构
   - 前端文件组织（pages, components, hooks, stores, services）
   - 后端文件组织（routes, controllers, services, models）
   - 共享类型包结构

2. **环境变量配置** - 前后端 .env.example 模板

3. **核心模块详细设计**

   - **房间管理模块**
     - 数据模型（Room, User, RoomMember, Video）
     - RESTful API 设计（创建/加入/离开/踢人）
     - 房间状态机（waiting → playing → paused → ended）
     - Redis 缓存策略（24 小时存储 + TTL 管理）

   - **视频同步机制**
     - Master-Slave 信令协议 JSON Schema
     - 客户端 NTP 时间校准流程（偏差 < 100ms）
     - 成员侧同步算法伪代码（目标 < 500ms 偏差）
     - 异常处理（网络抖动、断线重连、房主离线）

   - **RTC 集成模块**
     - TRTC SDK 初始化流程
     - 音视频流管理（推流/拉流/静音）
     - 适配层接口（便于未来替换底层 SDK）

   - **IM 消息系统**
     - TIM SDK 集成
     - 群聊消息收发

4. **腾讯云 SDK 集成步骤**
   - npm 包安装命令
   - UserSig 生成方案（后端签发）
   - TRTC/TIM 初始化代码模板
   - 关键错误处理

5. **开发任务分解表** - 4 周 20 工作日的具体任务
   - 第 1 周：环境搭建 + 基础架构（6 个任务）
   - 第 2 周：核心业务逻辑（6 个任务）
   - 第 3 周：实时通信集成（6 个任务）
   - 第 4 周：测试 + 优化 + 上线（6 个任务）
   - 每个任务包含：负责模块、工时、依赖、验收标准

6. **关键技术决策记录**
   - 为何选择 IM 信令而非 RTC DataChannel
   - Serverless 部署对 WebSocket 的限制及解决方案
   - 前端状态管理方案对比（Zustand 推荐）

7. **质量保障方案** - 单元测试、E2E 测试、性能基准

8. **上线清单** - 10 项生产环境准备检查

---

### Part 2 - 核心代码示例与 API 规格（MVP实施方案_Part2.md）

包含内容：

1. **前端核心代码示例**

   - **Zustand 状态管理** - 房间/视频/用户/聊天 4 个 store 示例
   - **useVideoSync Hook** - NTP 校准 + 同步检查逻辑
   - **useTRTC Hook** - TRTC 进房/推拉流完整实现

2. **后端核心代码示例**

   - **RoomService** - 创建房间、加入房间、离开房间、踢人等业务逻辑
   - **SyncService** - 播放控制命令处理、同步应答、偏差记录
   - **UserSig 生成** - HMAC-SHA1 签名算法 + API 路由

3. **完整 API 规格** - OpenAPI 格式

   - 认证接口（login, logout）
   - 房间管理接口（CRUD）
   - 同步协议接口（playback-control, ack）
   - 认证令牌接口（trtc-sig, tim-sig）
   - NTP 时间同步接口

4. **数据库初始化脚本** - SQL DDL

   - users, rooms, room_members, videos 表定义
   - 关键索引

5. **部署配置**

   - Vercel 前端部署（vercel.json）
   - 腾讯云 SCF 后端部署（serverless.yml）

---

### Part 3 - 故障排查与架构决策深度分析（MVP实施方案_Part3.md）

包含内容：

1. **故障诊断与处理指南**

   - **视频同步偏差** - 排查步骤、根本原因分析、解决方案表
   - **TRTC 进房失败** - 常见错误码、处理策略、完整错误处理代码
   - **消息未送达** - TIM 连接检查、消息发送调试

2. **架构决策深度分析**

   - **Redis vs 直接数据库** - 为何实时状态用 Redis
     - 性能对比：< 1ms vs 10-50ms
     - 并发支持：100,000 QPS vs 1,000 QPS
     - 混合方案：Redis 实时 + 定期持久化到 PostgreSQL

   - **Zustand vs Redux** - 为何 MVP 选择 Zustand
     - 代码量对比：50 行 vs 190 行
     - 学习曲线：简单 vs 复杂
     - 后期可迁移到 Redux

   - **HTTP 轮询 vs WebSocket vs IM 驱动** - 通信方案对比
     - 长轮询：高延迟、高成本、支持 100 人
     - WebSocket：低延迟、Serverless 不支持
     - IM 驱动（推荐）：低延迟、Serverless 友好、支持 1M 人
     - 三层混合方案：主 TIM + 辅 Redis + 降级轮询

3. **性能优化建议** - 按优先级分类

   - P0 MVP 必做：同步算法、NTP 校准、前端优化
   - P1 版本 1.1：消息去重、自适应码率、房间预热
   - P2 未来版本：AEC、降噪、背景虚化、录制

4. **安全考虑清单**

   - 认证与授权（JWT、UserSig、权限检查）
   - 数据隐私（HTTPS、密钥管理、消息加密）
   - 注入攻击防护（SQL 注入、XSS、CSRF）

5. **常见问题解答（FAQ）** - 5 个典型问题

   - 房主中断怎么办
   - 10 人消息是否会卡
   - 为什么是 500ms 延迟
   - 能否支持超过 10 人
   - 如何防止不当视频上传

---

## 快速参考

### 技术栈确定

| 层级 | 选型 | 备选 |
|------|------|------|
| 前端框架 | React 18 + Vite | Vue 3 |
| 状态管理 | Zustand | Redux, Recoil |
| 实时通话 | 腾讯云 TRTC | WebRTC, PeerJS |
| 即时通讯 | 腾讯云 TIM | Socket.IO, Pusher |
| 后端框架 | Express/Hono | Fastify, Koa |
| 数据库 | PostgreSQL + Redis | MySQL+Memcached |
| 部署 | Vercel + SCF | AWS Lambda, CloudFlare |

### 关键性能指标（SLA）

```
房间创建延迟        < 200ms
播放控制同步        < 500ms
消息发送到显示      < 1000ms
并发房间数          10 个
每房间人数          10 人
API 可用性          99.5%
```

### 核心文件清单

```
前端关键文件：
  - apps/web/src/stores/useRoomStore.ts          (房间状态)
  - apps/web/src/hooks/useVideoSync.ts           (同步逻辑)
  - apps/web/src/services/trtc/TRTCAdapter.ts   (RTC 适配)
  - apps/web/src/pages/Watch.tsx                 (观影页面)

后端关键文件：
  - apps/api/src/services/RoomService.ts         (房间业务)
  - apps/api/src/services/SyncService.ts         (同步业务)
  - apps/api/src/utils/tencent.ts                (腾讯云工具)
  - apps/api/src/routes/rooms.ts                 (房间 API)
  - apps/api/src/db/migrations/001_init.sql      (数据库)

共享类型：
  - packages/shared/src/types/room.ts            (房间类型)
  - packages/shared/src/types/sync.ts            (同步协议)
```

### 部署步骤速查

1. **本地开发**
   ```bash
   pnpm install
   pnpm run dev:web
   pnpm run dev:api
   ```

2. **前端部署到 Vercel**
   ```bash
   vercel deploy apps/web
   ```

3. **后端部署到腾讯云 SCF**
   ```bash
   serverless deploy
   ```

---

## 常见问题

**Q: 为什么分成 3 个文档？**
A: Part 1 是设计阶段的参考，Part 2 是开发参考，Part 3 是运维参考。这样便于不同角色查阅。

**Q: 代码示例是完整的吗？**
A: 代码示例展示核心逻辑，省略了部分边界情况处理和完整的错误捕捉。实际开发需要补充完整。

**Q: 这个方案支持多少用户？**
A: MVP 版本每个房间最多 10 人，支持 10 个并发房间（100 人总容量）。扩展到 1000 个房间需要做数据库分片和缓存优化。

**Q: 总工期真的是 4 周吗？**
A: 假设：
  - 团队有 React + Node.js 经验
  - 无重大 bug 和变更
  - 并行开发前后端
  
  如果团队不熟悉腾讯云 SDK，建议加 1 周进行 PoC。

**Q: MVP 上线后需要做什么？**
A: 优先级排序（参考 Part 3）：
  1. 用户反馈收集（1 周）
  2. 性能监控与优化（2 周）
  3. 新功能开发（屏幕共享、录制等）

---

## 文档版本信息

| 版本 | 日期 | 内容 | 适用场景 |
|------|------|------|---------|
| 1.0 | 2026-06-07 | 完整 MVP 方案 | 项目启动 |
| - | - | - | - |

**最后更新**：2026-06-07  
**维护团队**：技术架构组  
**反馈渠道**：提交 PR 或 Issue

---

## 使用指南

### 对于项目经理

- 先阅读 Part 1 的"开发任务分解表"，了解 4 周计划
- 按周跟进任务进度，每周评审一次验收标准

### 对于前端开发

- 阅读 Part 1 的"项目目录结构"和"前端核心代码示例"（Part 2）
- 按照 Zustand 示例搭建状态管理
- 参考 Hook 示例实现业务逻辑

### 对于后端开发

- 阅读 Part 1 的"核心模块详细设计"
- 参考 Part 2 的 RoomService/SyncService 实现业务逻辑
- 参考数据库脚本初始化数据表

### 对于 DevOps

- 参考 Part 2 的部署配置
- 参考 Part 3 的上线清单
- 配置监控告警

### 对于遇到问题的开发

- 先查看 Part 3 的"故障诊断与处理指南"
- 再查看 FAQ 部分
- 如仍未解决，提交详细的错误日志

---

**祝项目顺利！**

