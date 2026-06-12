// 播放控制动作
export type PlaybackAction = 'play' | 'pause' | 'seek' | 'set_video' | 'sync_request' | 'sync_ack';

// 播放控制信令（Master → Slave）
export interface PlaybackControlMessage {
  type: 'playback_control';
  action: PlaybackAction;
  time: number;           // 播放时间（毫秒）
  at: number;             // 发送时的同步时间戳
  nonce: string;          // 去重 ID
  roomId: string;
  senderId: string;
}

// 同步应答（Slave → Master，可选）
export interface SyncAckMessage {
  type: 'sync_ack';
  roomId: string;
  userId: string;
  currentTime: number;
  deviation: number;      // 与 Master 的偏差（毫秒）
  at: number;
}

// NTP 同步请求/响应
export interface NTPSyncResponse {
  serverTime: number;
  requestReceivedAt: number;
}

// TIM 自定义信令消息结构
export interface CustomSignalMessage {
  businessID: 'sync_control' | 'room_event';
  data: PlaybackControlMessage | RoomEventMessage;
}

// 房间事件
export type RoomEventType = 'member_join' | 'member_leave' | 'member_kick' | 'owner_transfer' | 'room_close';

export interface RoomEventMessage {
  type: 'room_event';
  event: RoomEventType;
  roomId: string;
  userId: string;
  username: string;
  at: number;
}
