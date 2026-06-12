import { query, getClient } from '../db/postgres.js';
import * as redisOps from '../db/redis.js';
import { createAppError } from '../middleware/errorHandler.js';
import {
  isMemoryMode,
  memoryCreateRoom,
  memoryFindRoomById,
  memoryFindUserById,
  memoryUpdateRoom,
  memoryListRooms,
  memoryAddRoomMember,
  memoryFindRoomMember,
  memoryRemoveRoomMember,
  memoryGetRoomMembers,
  memoryDeleteRoomMessages,
} from '../db/memory.js';

/**
 * Create a new room
 */
export const createRoom = async (
  name: string,
  ownerId: string,
  maxMembers: number = 10,
  ownerUsername?: string
): Promise<{
  id: string;
  name: string;
  ownerId: string;
  status: string;
  maxMembers: number;
  currentMembers: number;
  createdAt: string;
}> => {
  if (isMemoryMode()) {
    const room = memoryCreateRoom(name, ownerId, maxMembers);

    // Set initial sync state
    await redisOps.setRoomState(room.id, {
      playbackTime: 0,
      isPlaying: false,
      lastSyncAt: Date.now(),
      videoUrl: '',
    });

    // Add owner as the first member (resolve username from JWT or memory user record)
    const resolvedOwnerName = ownerUsername || memoryFindUserById(ownerId)?.username;
    await joinRoom(room.id, ownerId, resolvedOwnerName);

    return {
      id: room.id,
      name: room.name,
      ownerId: room.owner_id,
      status: room.status,
      maxMembers: room.max_members,
      currentMembers: room.current_members,
      createdAt: room.created_at,
    };
  }

  const result = await query(
    `INSERT INTO rooms (name, owner_id, max_members)
     VALUES ($1, $2, $3)
     RETURNING id, name, owner_id, status, max_members, current_members, created_at`,
    [name, ownerId, maxMembers]
  );

  const room = result.rows[0]!;

  // Set initial sync state in Redis
  await redisOps.setRoomState(room.id, {
    playbackTime: 0,
    isPlaying: false,
    lastSyncAt: Date.now(),
    videoUrl: '',
  });

  // Add owner as the first member
  await joinRoom(room.id, ownerId, ownerUsername);

  return {
    id: room.id,
    name: room.name,
    ownerId: room.owner_id,
    status: room.status,
    maxMembers: room.max_members,
    currentMembers: room.current_members,
    createdAt: room.created_at,
  };
};

/**
 * Get room by ID (from PostgreSQL)
 */
export const getRoomById = async (
  roomId: string
): Promise<{
  id: string;
  name: string;
  ownerId: string;
  status: string;
  maxMembers: number;
  currentMembers: number;
  videoUrl: string | null;
  videoTitle: string | null;
  syncState: {
    playbackTime: number;
    isPlaying: boolean;
    lastSyncAt: number;
    videoUrl: string;
  };
  createdAt: string;
  updatedAt: string;
}> => {
  if (isMemoryMode()) {
    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }

    // Get live sync state from memory Redis
    const redisState = await redisOps.getRoomState(roomId);
    const syncState = redisState || {
      playbackTime: room.sync_playback_time || 0,
      isPlaying: room.sync_is_playing || false,
      lastSyncAt: room.sync_last_at || 0,
      videoUrl: room.video_url || '',
    };

    return {
      id: room.id,
      name: room.name,
      ownerId: room.owner_id,
      status: room.status,
      maxMembers: room.max_members,
      currentMembers: room.current_members,
      videoUrl: room.video_url,
      videoTitle: room.video_title,
      syncState,
      createdAt: room.created_at,
      updatedAt: room.updated_at,
    };
  }

  const result = await query(
    `SELECT id, name, owner_id, status, max_members, current_members,
            video_url, video_title, sync_playback_time, sync_is_playing, sync_last_at,
            created_at, updated_at
     FROM rooms WHERE id = $1`,
    [roomId]
  );

  if (result.rows.length === 0) {
    throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
  }

  const room = result.rows[0]!;

  // Get live sync state from Redis (prefer Redis over DB for real-time data)
  const redisState = await redisOps.getRoomState(roomId);
  const syncState = redisState || {
    playbackTime: room.sync_playback_time || 0,
    isPlaying: room.sync_is_playing || false,
    lastSyncAt: room.sync_last_at || 0,
    videoUrl: room.video_url || '',
  };

  return {
    id: room.id,
    name: room.name,
    ownerId: room.owner_id,
    status: room.status,
    maxMembers: room.max_members,
    currentMembers: room.current_members,
    videoUrl: room.video_url || null,
    videoTitle: room.video_title || null,
    syncState,
    createdAt: room.created_at,
    updatedAt: room.updated_at,
  };
};

/**
 * List rooms with pagination
 */
export const listRooms = async (
  page: number = 1,
  limit: number = 20
): Promise<{
  items: Array<{
    id: string;
    name: string;
    ownerId: string;
    status: string;
    maxMembers: number;
    currentMembers: number;
    createdAt: string;
  }>;
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}> => {
  if (isMemoryMode()) {
    const { items, total } = memoryListRooms(page, limit);
    return {
      items: items.map(room => ({
        id: room.id,
        name: room.name,
        ownerId: room.owner_id,
        status: room.status,
        maxMembers: room.max_members,
        currentMembers: room.current_members,
        createdAt: room.created_at,
      })),
      total,
      page,
      limit,
      hasMore: (page - 1) * limit + limit < total,
    };
  }

  const offset = (page - 1) * limit;

  const countResult = await query('SELECT COUNT(*) FROM rooms WHERE status != $1', ['ended']);
  const total = parseInt(countResult.rows[0]!.count, 10);

  const result = await query(
    `SELECT id, name, owner_id, status, max_members, current_members, created_at
     FROM rooms WHERE status != $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    ['ended', limit, offset]
  );

  const items = result.rows.map((row: Record<string, unknown>) => ({
    id: row.id as string,
    name: row.name as string,
    ownerId: row.owner_id as string,
    status: row.status as string,
    maxMembers: row.max_members as number,
    currentMembers: row.current_members as number,
    createdAt: row.created_at as string,
  }));

  return {
    items,
    total,
    page,
    limit,
    hasMore: offset + limit < total,
  };
};

/**
 * Join a room
 */
export const joinRoom = async (
  roomId: string,
  userId: string,
  username?: string
): Promise<{
  roomId: string;
  userId: string;
  userRole: string;
}> => {
  if (isMemoryMode()) {
    // Check if room exists and is not ended
    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }

    if (room.status === 'ended') {
      throw createAppError('房间已结束', 400, 'ROOM_ENDED');
    }

    // Check if already in room - 如果已在房间中直接返回成功
    const existingMember = memoryFindRoomMember(roomId, userId);
    if (existingMember) {
      const userRole = room.owner_id === userId ? 'owner' : 'member';
      return { roomId, userId, userRole };
    }

    // Check if room is full
    if (room.current_members >= room.max_members) {
      throw createAppError('房间人数已满', 400, 'ROOM_FULL');
    }

    // Determine role
    const userRole = room.owner_id === userId ? 'owner' : 'member';

    // Resolve username: prefer caller-supplied (from JWT) -> users map -> truncated userId
    const resolvedUsername =
      (username && username !== 'unknown' ? username : null) ||
      memoryFindUserById(userId)?.username ||
      `用户${userId.slice(0, 6)}`;

    // Add member with username so it survives restarts/missing user records
    memoryAddRoomMember(roomId, userId, userRole, resolvedUsername);

    // Update room member count
    memoryUpdateRoom(roomId, { current_members: room.current_members + 1 });

    // Update Redis
    await redisOps.addRoomMember(roomId, userId);
    await redisOps.setUserOnline(userId, roomId);

    return { roomId, userId, userRole };
  }

  // Check if room exists and is not ended
  const roomResult = await query(
    'SELECT id, status, max_members, current_members, owner_id FROM rooms WHERE id = $1',
    [roomId]
  );

  if (roomResult.rows.length === 0) {
    throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
  }

  const room = roomResult.rows[0]!;

  if (room.status === 'ended') {
    throw createAppError('房间已结束', 400, 'ROOM_ENDED');
  }

  // Check if already in room
  const memberResult = await query(
    'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
    [roomId, userId]
  );

  if (memberResult.rows.length > 0) {
    throw createAppError('您已在房间中', 400, 'ALREADY_IN_ROOM');
  }

  // Check if room is full
  if (room.current_members >= room.max_members) {
    throw createAppError('房间人数已满', 400, 'ROOM_FULL');
  }

  // Determine role: owner gets 'owner', others get 'member'
  const userRole = room.owner_id === userId ? 'owner' : 'member';

  // Use transaction for atomic update
  const client = await getClient();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO room_members (room_id, user_id, user_role)
       VALUES ($1, $2, $3)`,
      [roomId, userId, userRole]
    );

    await client.query(
      `UPDATE rooms SET current_members = current_members + 1, updated_at = NOW() WHERE id = $1`,
      [roomId]
    );

    // If room was waiting and now has members, set status to waiting (keep as is)
    // Only update if it was 'waiting' and we're the first non-owner member
    if (room.status === 'waiting' && room.current_members === 0) {
      await client.query(
        `UPDATE rooms SET status = 'waiting', updated_at = NOW() WHERE id = $1`,
        [roomId]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  // Update Redis
  await redisOps.addRoomMember(roomId, userId);
  await redisOps.setUserOnline(userId, roomId);

  return { roomId, userId, userRole };
};

/**
 * Leave a room
 */
export const leaveRoom = async (
  roomId: string,
  userId: string
): Promise<{ roomId: string; userId: string }> => {
  if (isMemoryMode()) {
    // Check if user is in the room
    const member = memoryFindRoomMember(roomId, userId);
    if (!member) {
      throw createAppError('您不在此房间中', 400, 'NOT_IN_ROOM');
    }

    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }

    // Remove member
    memoryRemoveRoomMember(roomId, userId);

    // Update room member count
    memoryUpdateRoom(roomId, { current_members: room.current_members - 1 });

    // If the owner leaves, close the room
    if (member.user_role === 'owner') {
      memoryUpdateRoom(roomId, { status: 'ended' });
    }

    // Get updated room after modifications
    const updatedRoom = memoryFindRoomById(roomId);
    if (updatedRoom && updatedRoom.current_members <= 0) {
      memoryUpdateRoom(roomId, { status: 'ended' });
    }

    // Update Redis
    await redisOps.removeRoomMember(roomId, userId);
    await redisOps.setUserOffline(userId);

    // If owner left, delete room Redis data
    if (member.user_role === 'owner') {
      await redisOps.deleteRoomData(roomId);
    }

    return { roomId, userId };
  }

  // Check if user is in the room
  const memberResult = await query(
    'SELECT id, user_role FROM room_members WHERE room_id = $1 AND user_id = $2',
    [roomId, userId]
  );

  if (memberResult.rows.length === 0) {
    throw createAppError('您不在此房间中', 400, 'NOT_IN_ROOM');
  }

  const member = memberResult.rows[0]!;

  // Use transaction
  const client = await getClient();
  try {
    await client.query('BEGIN');

    await client.query(
      'DELETE FROM room_members WHERE room_id = $1 AND user_id = $2',
      [roomId, userId]
    );

    await client.query(
      `UPDATE rooms SET current_members = current_members - 1, updated_at = NOW() WHERE id = $1`,
      [roomId]
    );

    // If the owner leaves, close the room
    if (member.user_role === 'owner') {
      await client.query(
        `UPDATE rooms SET status = 'ended', updated_at = NOW() WHERE id = $1`,
        [roomId]
      );
    }

    // If room is now empty, set to ended
    const roomResult = await client.query(
      'SELECT current_members FROM rooms WHERE id = $1',
      [roomId]
    );
    if (roomResult.rows.length > 0 && roomResult.rows[0]!.current_members <= 0) {
      await client.query(
        `UPDATE rooms SET status = 'ended', updated_at = NOW() WHERE id = $1`,
        [roomId]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  // Update Redis
  await redisOps.removeRoomMember(roomId, userId);
  await redisOps.setUserOffline(userId);

  // If owner left, delete room Redis data
  if (member.user_role === 'owner') {
    await redisOps.deleteRoomData(roomId);
  }

  return { roomId, userId };
};

/**
 * Kick a member from a room (only owner can do this)
 */
export const kickMember = async (
  roomId: string,
  ownerId: string,
  targetUserId: string
): Promise<{ roomId: string; kickedUserId: string }> => {
  if (isMemoryMode()) {
    // Verify owner
    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }

    if (room.owner_id !== ownerId) {
      throw createAppError('仅房主可执行此操作', 403, 'NOT_ROOM_OWNER');
    }

    // Cannot kick yourself
    if (ownerId === targetUserId) {
      throw createAppError('不能将自己踢出房间', 400, 'CANNOT_KICK_SELF');
    }

    // Check if target is in room
    const targetMember = memoryFindRoomMember(roomId, targetUserId);
    if (!targetMember) {
      throw createAppError('该用户不在此房间中', 400, 'NOT_IN_ROOM');
    }

    // Remove member
    memoryRemoveRoomMember(roomId, targetUserId);
    memoryUpdateRoom(roomId, { current_members: room.current_members - 1 });

    // Update Redis
    await redisOps.removeRoomMember(roomId, targetUserId);
    await redisOps.setUserOffline(targetUserId);

    return { roomId, kickedUserId: targetUserId };
  }

  // Verify owner
  const roomResult = await query(
    'SELECT owner_id FROM rooms WHERE id = $1',
    [roomId]
  );

  if (roomResult.rows.length === 0) {
    throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
  }

  if (roomResult.rows[0]!.owner_id !== ownerId) {
    throw createAppError('仅房主可执行此操作', 403, 'NOT_ROOM_OWNER');
  }

  // Cannot kick yourself
  if (ownerId === targetUserId) {
    throw createAppError('不能将自己踢出房间', 400, 'CANNOT_KICK_SELF');
  }

  // Check if target is in room
  const memberResult = await query(
    'SELECT id FROM room_members WHERE room_id = $1 AND user_id = $2',
    [roomId, targetUserId]
  );

  if (memberResult.rows.length === 0) {
    throw createAppError('该用户不在此房间中', 400, 'NOT_IN_ROOM');
  }

  // Remove member (similar to leaveRoom but without ownership check)
  const client = await getClient();
  try {
    await client.query('BEGIN');

    await client.query(
      'DELETE FROM room_members WHERE room_id = $1 AND user_id = $2',
      [roomId, targetUserId]
    );

    await client.query(
      `UPDATE rooms SET current_members = current_members - 1, updated_at = NOW() WHERE id = $1`,
      [roomId]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  // Update Redis
  await redisOps.removeRoomMember(roomId, targetUserId);
  await redisOps.setUserOffline(targetUserId);

  return { roomId, kickedUserId: targetUserId };
};

/**
 * Delete a room (only owner can do this)
 */
export const deleteRoom = async (
  roomId: string,
  ownerId: string
): Promise<{ roomId: string }> => {
  if (isMemoryMode()) {
    // Verify owner
    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }

    if (room.owner_id !== ownerId) {
      throw createAppError('仅房主可执行此操作', 403, 'NOT_ROOM_OWNER');
    }

    // Set room to ended status
    memoryUpdateRoom(roomId, { status: 'ended' });

    // Get all room members for offline cleanup
    const members = memoryGetRoomMembers(roomId);

    // Remove all members
    for (const member of members) {
      memoryRemoveRoomMember(roomId, member.user_id);
    }

    // Clean up Redis data
    await redisOps.deleteRoomData(roomId);

    // Clean up chat messages
    memoryDeleteRoomMessages(roomId);

    // Set all room members offline in Redis
    for (const member of members) {
      await redisOps.setUserOffline(member.user_id);
    }

    return { roomId };
  }

  // Verify owner
  const roomResult = await query(
    'SELECT owner_id FROM rooms WHERE id = $1',
    [roomId]
  );

  if (roomResult.rows.length === 0) {
    throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
  }

  if (roomResult.rows[0]!.owner_id !== ownerId) {
    throw createAppError('仅房主可执行此操作', 403, 'NOT_ROOM_OWNER');
  }

  // Set room to ended status
  await query(
    `UPDATE rooms SET status = 'ended', updated_at = NOW() WHERE id = $1`,
    [roomId]
  );

  // Delete all members from the room
  await query('DELETE FROM room_members WHERE room_id = $1', [roomId]);

  // Clean up Redis data
  await redisOps.deleteRoomData(roomId);

  // Set all room members offline in Redis
  const members = await redisOps.getRoomMembers(roomId);
  for (const memberId of members) {
    await redisOps.setUserOffline(memberId);
  }

  return { roomId };
};

/**
 * Get all members of a room (with username)
 */
export const getRoomMembers = async (
  roomId: string
): Promise<Array<{
  id: string;
  roomId: string;
  userId: string;
  username: string;
  userRole: 'owner' | 'member';
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinedAt: string;
}>> => {
  if (isMemoryMode()) {
    const room = memoryFindRoomById(roomId);
    if (!room) {
      throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
    }
    const members = memoryGetRoomMembers(roomId);
    return members.map(m => {
      // Prefer the username stored on the member record (captured at join time);
      // fall back to the users map, then to a truncated userId instead of 'unknown'.
      const user = memoryFindUserById(m.user_id);
      const username = m.username && m.username !== 'unknown'
        ? m.username
        : user?.username || `用户${m.user_id.slice(0, 6)}`;
      return {
        id: m.id,
        roomId: m.room_id,
        userId: m.user_id,
        username,
        userRole: (m.user_role as 'owner' | 'member'),
        audioEnabled: false,
        videoEnabled: false,
        joinedAt: m.joined_at || new Date().toISOString(),
      };
    });
  }

  // Verify room exists
  const roomResult = await query(
    'SELECT id FROM rooms WHERE id = $1',
    [roomId]
  );
  if (roomResult.rows.length === 0) {
    throw createAppError('房间不存在', 404, 'ROOM_NOT_FOUND');
  }

  const result = await query(
    `SELECT rm.id, rm.room_id, rm.user_id, rm.user_role, rm.joined_at, u.username
     FROM room_members rm
     JOIN users u ON u.id = rm.user_id
     WHERE rm.room_id = $1
     ORDER BY rm.joined_at ASC`,
    [roomId]
  );

  return result.rows.map((row: Record<string, unknown>) => ({
    id: row.id as string,
    roomId: row.room_id as string,
    userId: row.user_id as string,
    username: row.username as string,
    userRole: row.user_role as 'owner' | 'member',
    audioEnabled: false,
    videoEnabled: false,
    joinedAt: (row.joined_at as Date | string | undefined)
      ? new Date(row.joined_at as string).toISOString()
      : new Date().toISOString(),
  }));
};

/**
 * Update room sync state (both Redis and PostgreSQL)
 */
export const updateSyncState = async (
  roomId: string,
  syncState: {
    playbackTime: number;
    isPlaying: boolean;
    lastSyncAt: number;
    videoUrl?: string;
  }
): Promise<void> => {
  // Update Redis (real-time)
  await redisOps.setRoomState(roomId, syncState);

  if (isMemoryMode()) {
    // Update in-memory room
    memoryUpdateRoom(roomId, {
      sync_playback_time: syncState.playbackTime,
      sync_is_playing: syncState.isPlaying,
      sync_last_at: syncState.lastSyncAt,
      video_url: syncState.videoUrl || null,
    });
    return;
  }

  // Update PostgreSQL (persistent)
  await query(
    `UPDATE rooms
     SET sync_playback_time = $2,
         sync_is_playing = $3,
         sync_last_at = $4,
         video_url = $5,
         updated_at = NOW()
     WHERE id = $1`,
    [
      roomId,
      syncState.playbackTime,
      syncState.isPlaying,
      syncState.lastSyncAt,
      syncState.videoUrl || null,
    ]
  );
};