import { v4 as uuidv4 } from 'uuid';

// Check if memory mode is enabled
export const isMemoryMode = (): boolean => process.env['USE_MEMORY_DB'] === 'true';

// --- User Storage ---
interface MemoryUser {
  id: string;
  username: string;
  password_hash: string;
  email: string | null;
  avatar: string | null;
}

const usersByUsername = new Map<string, MemoryUser>();
const usersById = new Map<string, MemoryUser>();

export const memoryCreateUser = (username: string, passwordHash: string): MemoryUser => {
  const id = uuidv4();
  const user: MemoryUser = { id, username, password_hash: passwordHash, email: null, avatar: null };
  usersByUsername.set(username, user);
  usersById.set(id, user);
  return user;
};

export const memoryFindUserByUsername = (username: string): MemoryUser | undefined => {
  return usersByUsername.get(username);
};

export const memoryFindUserById = (userId: string): MemoryUser | undefined => {
  return usersById.get(userId);
};

// --- Room Storage ---
interface MemoryRoom {
  id: string;
  name: string;
  owner_id: string;
  status: string;
  max_members: number;
  current_members: number;
  video_url: string | null;
  video_title: string | null;
  sync_playback_time: number;
  sync_is_playing: boolean;
  sync_last_at: number;
  created_at: string;
  updated_at: string;
}

const roomsById = new Map<string, MemoryRoom>();

export const memoryCreateRoom = (name: string, ownerId: string, maxMembers: number): MemoryRoom => {
  const id = uuidv4();
  const now = new Date().toISOString();
  const room: MemoryRoom = {
    id,
    name,
    owner_id: ownerId,
    status: 'waiting',
    max_members: maxMembers,
    current_members: 0,
    video_url: null,
    video_title: null,
    sync_playback_time: 0,
    sync_is_playing: false,
    sync_last_at: Date.now(),
    created_at: now,
    updated_at: now,
  };
  roomsById.set(id, room);
  return room;
};

export const memoryFindRoomById = (roomId: string): MemoryRoom | undefined => {
  return roomsById.get(roomId);
};

export const memoryUpdateRoom = (roomId: string, updates: Partial<MemoryRoom>): void => {
  const room = roomsById.get(roomId);
  if (room) {
    Object.assign(room, updates, { updated_at: new Date().toISOString() });
  }
};

export const memoryListRooms = (page: number, limit: number): { items: MemoryRoom[]; total: number } => {
  const activeRooms = Array.from(roomsById.values()).filter(r => r.status !== 'ended');
  activeRooms.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const total = activeRooms.length;
  const offset = (page - 1) * limit;
  const items = activeRooms.slice(offset, offset + limit);
  return { items, total };
};

// --- Room Member Storage ---
interface MemoryRoomMember {
  id: string;
  room_id: string;
  user_id: string;
  username: string;
  user_role: string;
  joined_at: string;
}

const roomMembersByComposite = new Map<string, MemoryRoomMember>(); // key: roomId:userId

export const memoryAddRoomMember = (
  roomId: string,
  userId: string,
  userRole: string,
  username: string
): MemoryRoomMember => {
  const key = `${roomId}:${userId}`;
  const member: MemoryRoomMember = {
    id: uuidv4(),
    room_id: roomId,
    user_id: userId,
    username,
    user_role: userRole,
    joined_at: new Date().toISOString(),
  };
  roomMembersByComposite.set(key, member);
  return member;
};

export const memoryFindRoomMember = (roomId: string, userId: string): MemoryRoomMember | undefined => {
  return roomMembersByComposite.get(`${roomId}:${userId}`);
};

export const memoryRemoveRoomMember = (roomId: string, userId: string): void => {
  roomMembersByComposite.delete(`${roomId}:${userId}`);
};

export const memoryGetRoomMembers = (roomId: string): MemoryRoomMember[] => {
  return Array.from(roomMembersByComposite.values()).filter(m => m.room_id === roomId);
};

// --- Chat Message Storage ---
interface MemoryMessage {
  id: string;
  roomId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: number;
}

const messagesByRoom = new Map<string, MemoryMessage[]>();

export const memoryAddMessage = (
  roomId: string,
  userId: string,
  username: string,
  content: string
): MemoryMessage => {
  const msg: MemoryMessage = {
    id: uuidv4(),
    roomId,
    userId,
    username,
    content,
    timestamp: Date.now(),
  };
  let arr = messagesByRoom.get(roomId);
  if (!arr) {
    arr = [];
    messagesByRoom.set(roomId, arr);
  }
  arr.push(msg);
  // Limit storage to last 500 messages per room
  if (arr.length > 500) {
    arr.splice(0, arr.length - 500);
  }
  return msg;
};

export const memoryGetMessagesSince = (roomId: string, since: number): MemoryMessage[] => {
  const arr = messagesByRoom.get(roomId) || [];
  if (!since) return arr.slice();
  return arr.filter(m => m.timestamp > since);
};

export const memoryDeleteRoomMessages = (roomId: string): void => {
  messagesByRoom.delete(roomId);
};

// --- Room State Storage (Redis-like) ---
interface RoomState {
  playbackTime: number;
  isPlaying: boolean;
  lastSyncAt: number;
  videoUrl: string;
}

const roomStates = new Map<string, RoomState>();

export const memorySetRoomState = (roomId: string, state: Partial<RoomState> & Pick<RoomState, 'playbackTime' | 'isPlaying' | 'lastSyncAt'>): void => {
  roomStates.set(roomId, { videoUrl: '', ...state });
};

export const memoryGetRoomState = (roomId: string): RoomState | null => {
  return roomStates.get(roomId) ?? null;
};

export const memoryDeleteRoomState = (roomId: string): void => {
  roomStates.delete(roomId);
};

// --- Room Member Set (Redis-like) ---
const roomMemberSets = new Map<string, Set<string>>();

export const memoryAddRoomMemberToSet = (roomId: string, userId: string): void => {
  let set = roomMemberSets.get(roomId);
  if (!set) {
    set = new Set<string>();
    roomMemberSets.set(roomId, set);
  }
  set.add(userId);
};

export const memoryRemoveRoomMemberFromSet = (roomId: string, userId: string): void => {
  const set = roomMemberSets.get(roomId);
  if (set) {
    set.delete(userId);
  }
};

export const memoryGetRoomMemberSet = (roomId: string): string[] => {
  const set = roomMemberSets.get(roomId);
  return set ? Array.from(set) : [];
};

export const memoryDeleteRoomMemberSet = (roomId: string): void => {
  roomMemberSets.delete(roomId);
};

// --- User Room/Online Tracking (Redis-like) ---
const userRooms = new Map<string, string>();
const userOnline = new Map<string, string>();

export const memorySetUserOnline = (userId: string, roomId: string): void => {
  userRooms.set(userId, roomId);
  userOnline.set(userId, '1');
};

export const memoryGetUserCurrentRoom = (userId: string): string | null => {
  return userRooms.get(userId) ?? null;
};

export const memorySetUserOffline = (userId: string): void => {
  userRooms.delete(userId);
  userOnline.delete(userId);
};