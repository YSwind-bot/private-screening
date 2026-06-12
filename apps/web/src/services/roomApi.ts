import api from './api';

interface Room {
  id: string;
  name: string;
  ownerId: string;
  status: 'waiting' | 'playing' | 'paused' | 'ended';
  maxMembers: number;
  currentMembers: number;
  videoId?: string;
  syncState: {
    playbackTime: number;
    isPlaying: boolean;
    lastSyncAt: number;
    videoUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface RoomSyncState {
  playbackTime: number;
  isPlaying: boolean;
  lastSyncAt: number;
  videoUrl?: string;
}

interface TRTCTokenResponse {
  appId: number;
  userId: string;
  userSig: string;
  roomId: string;
  expireTime: number;
}

interface NTPSyncResponse {
  serverTime: number;
  requestReceivedAt: number;
}

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface RoomMemberApi {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  userRole: 'owner' | 'member';
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinedAt: string;
}

export interface ChatMessageApi {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: number;
}

export const roomApi = {
  createRoom: async (name: string, maxMembers?: number): Promise<Room> => {
    const res = await api.post<Room>('/rooms', { name, maxMembers });
    return res.data;
  },

  getRoomDetail: async (roomId: string): Promise<Room> => {
    const res = await api.get<Room>(`/rooms/${roomId}`);
    return res.data;
  },

  listRooms: async (page?: number, limit?: number): Promise<PaginatedResponse<Room>> => {
    const res = await api.get<PaginatedResponse<Room>>('/rooms', {
      params: { page, limit },
    });
    return res.data;
  },

  joinRoom: async (roomId: string): Promise<Room> => {
    const res = await api.post<Room>(`/rooms/${roomId}/join`);
    return res.data;
  },

  leaveRoom: async (roomId: string): Promise<void> => {
    await api.post(`/rooms/${roomId}/leave`);
  },

  kickMember: async (roomId: string, userId: string): Promise<void> => {
    await api.post(`/rooms/${roomId}/kick`, { userId });
  },

  deleteRoom: async (roomId: string): Promise<void> => {
    await api.delete(`/rooms/${roomId}`);
  },

  getTRTCToken: async (roomId: string): Promise<TRTCTokenResponse> => {
    const res = await api.get<TRTCTokenResponse>(`/rooms/${roomId}/trtc-token`);
    return res.data;
  },

  getNTPSync: async (): Promise<NTPSyncResponse> => {
    const res = await api.get<NTPSyncResponse>('/sync/ntp-sync');
    return res.data;
  },

  getRoomSyncState: async (roomId: string): Promise<RoomSyncState> => {
    const res = await api.get<RoomSyncState>(`/sync/rooms/${roomId}/state`);
    return res.data;
  },

  updateRoomSyncState: async (roomId: string, state: Partial<RoomSyncState>): Promise<RoomSyncState> => {
    const res = await api.put<RoomSyncState>(`/sync/rooms/${roomId}/state`, state);
    return res.data;
  },

  getRoomMembers: async (roomId: string): Promise<RoomMemberApi[]> => {
    const res = await api.get<{ items: RoomMemberApi[] }>(`/rooms/${roomId}/members`);
    return res.data.items;
  },

  getMessages: async (roomId: string, since: number = 0): Promise<ChatMessageApi[]> => {
    const res = await api.get<{ items: ChatMessageApi[] }>(`/rooms/${roomId}/messages`, {
      params: { since },
    });
    return res.data.items;
  },

  sendChatMessage: async (roomId: string, content: string): Promise<ChatMessageApi> => {
    const res = await api.post<ChatMessageApi>(`/rooms/${roomId}/messages`, { content });
    return res.data;
  },
};
