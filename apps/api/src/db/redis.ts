import Redis from 'ioredis';
import {
  isMemoryMode,
  memorySetRoomState,
  memoryGetRoomState,
  memoryDeleteRoomState,
  memoryAddRoomMemberToSet,
  memoryRemoveRoomMemberFromSet,
  memoryGetRoomMemberSet,
  memoryDeleteRoomMemberSet,
  memorySetUserOnline,
  memoryGetUserCurrentRoom,
  memorySetUserOffline,
} from './memory.js';

const USE_MEMORY_DB = isMemoryMode();

let redis: Redis | null = null;

if (!USE_MEMORY_DB) {
  redis = new Redis(process.env['REDIS_URL'] || 'redis://localhost:6379/0', {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 2000);
      return delay;
    },
  });

  redis.on('error', (err: Error) => {
    console.error('[private-screening] Redis connection error:', err);
  });

  redis.on('connect', () => {
    console.log('[private-screening] Redis connected');
  });
} else {
  console.log('[private-screening] Using memory Redis (USE_MEMORY_DB=true)');
}

const getRedis = (): Redis => {
  if (!redis) throw new Error('[private-screening] Redis not initialized');
  return redis;
};

// Key prefixes to avoid collision
const ROOM_KEY = 'room:';
const ROOM_STATE_KEY = 'room:state:';
const ROOM_MEMBERS_KEY = 'room:members:';
const USER_ROOM_KEY = 'user:room:';
const USER_ONLINE_KEY = 'user:online:';

// Room state operations
export const setRoomState = async (
  roomId: string,
  state: {
    playbackTime: number;
    isPlaying: boolean;
    lastSyncAt: number;
    videoUrl?: string;
  }
): Promise<void> => {
  if (USE_MEMORY_DB) {
    memorySetRoomState(roomId, state);
    return;
  }
  await getRedis().hmset(
    `${ROOM_STATE_KEY}${roomId}`,
    'playbackTime',
    String(state.playbackTime),
    'isPlaying',
    String(state.isPlaying),
    'lastSyncAt',
    String(state.lastSyncAt),
    'videoUrl',
    state.videoUrl || ''
  );
};

export const getRoomState = async (
  roomId: string
): Promise<{
  playbackTime: number;
  isPlaying: boolean;
  lastSyncAt: number;
  videoUrl: string;
} | null> => {
  if (USE_MEMORY_DB) {
    return memoryGetRoomState(roomId);
  }
  const data = await getRedis().hgetall(`${ROOM_STATE_KEY}${roomId}`);
  if (!data || Object.keys(data).length === 0) {
    return null;
  }
  return {
    playbackTime: parseInt(data['playbackTime'] || '0', 10),
    isPlaying: data['isPlaying'] === 'true',
    lastSyncAt: parseInt(data['lastSyncAt'] || '0', 10),
    videoUrl: data['videoUrl'] || '',
  };
};

// Room member operations
export const addRoomMember = async (roomId: string, userId: string): Promise<void> => {
  if (USE_MEMORY_DB) {
    memoryAddRoomMemberToSet(roomId, userId);
    return;
  }
  await getRedis().sadd(`${ROOM_MEMBERS_KEY}${roomId}`, userId);
};

export const removeRoomMember = async (roomId: string, userId: string): Promise<void> => {
  if (USE_MEMORY_DB) {
    memoryRemoveRoomMemberFromSet(roomId, userId);
    return;
  }
  await getRedis().srem(`${ROOM_MEMBERS_KEY}${roomId}`, userId);
};

export const getRoomMembers = async (roomId: string): Promise<string[]> => {
  if (USE_MEMORY_DB) {
    return memoryGetRoomMemberSet(roomId);
  }
  const members = await getRedis().smembers(`${ROOM_MEMBERS_KEY}${roomId}`);
  return members;
};

// User online / current room tracking
export const setUserOnline = async (userId: string, roomId: string): Promise<void> => {
  if (USE_MEMORY_DB) {
    memorySetUserOnline(userId, roomId);
    return;
  }
  await getRedis().set(`${USER_ROOM_KEY}${userId}`, roomId);
  await getRedis().set(`${USER_ONLINE_KEY}${userId}`, '1');
};

export const getUserCurrentRoom = async (userId: string): Promise<string | null> => {
  if (USE_MEMORY_DB) {
    return memoryGetUserCurrentRoom(userId);
  }
  const roomId = await getRedis().get(`${USER_ROOM_KEY}${userId}`);
  return roomId;
};

export const setUserOffline = async (userId: string): Promise<void> => {
  if (USE_MEMORY_DB) {
    memorySetUserOffline(userId);
    return;
  }
  await getRedis().del(`${USER_ROOM_KEY}${userId}`);
  await getRedis().del(`${USER_ONLINE_KEY}${userId}`);
};

// Delete room data from Redis
export const deleteRoomData = async (roomId: string): Promise<void> => {
  if (USE_MEMORY_DB) {
    memoryDeleteRoomState(roomId);
    memoryDeleteRoomMemberSet(roomId);
    return;
  }
  await getRedis().del(`${ROOM_STATE_KEY}${roomId}`);
  await getRedis().del(`${ROOM_MEMBERS_KEY}${roomId}`);
  await getRedis().del(`${ROOM_KEY}${roomId}`);
};

export default redis;