// 房间状态
export type RoomStatus = 'waiting' | 'playing' | 'paused' | 'ended';

// 房间同步状态
export interface RoomSyncState {
  playbackTime: number;    // 当前播放时间（毫秒）
  isPlaying: boolean;
  lastSyncAt: number;      // 最后同步时间戳
  videoUrl?: string;
}

// 房间模型
export interface Room {
  id: string;
  name: string;
  ownerId: string;
  status: RoomStatus;
  maxMembers: number;
  currentMembers: number;
  videoId?: string;
  syncState: RoomSyncState;
  createdAt: string;
  updatedAt: string;
}

// 创建房间请求
export interface CreateRoomRequest {
  name: string;
  maxMembers?: number;
}

// 加入房间请求
export interface JoinRoomRequest {
  roomId: string;
  userId: string;
}
