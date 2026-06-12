import { Request, Response, NextFunction } from 'express';
import * as roomService from '../services/roomService.js';
import * as redisOps from '../db/redis.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { createAppError } from '../middleware/errorHandler.js';

/**
 * NTP time synchronization endpoint
 * Returns server time for client-side clock calibration
 */
export const ntpSync = (
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestReceivedAt = Date.now();
  res.json({
    success: true,
    data: {
      serverTime: Date.now(),
      requestReceivedAt,
    },
  });
};

/**
 * Get room sync state
 */
export const getRoomSyncState = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw createAppError('请先登录', 401, 'AUTH_REQUIRED');
    }

    const roomId = req.params['roomId'] as string | undefined;
    if (!roomId) {
      throw createAppError('缺少房间 ID', 400, 'MISSING_ROOM_ID');
    }

    // Verify room exists
    await roomService.getRoomById(roomId);

    // Get sync state from Redis (real-time)
    const syncState = await redisOps.getRoomState(roomId);

    if (!syncState) {
      // Fallback to database data
      const room = await roomService.getRoomById(roomId);
      res.json({
        success: true,
        data: room.syncState,
      });
      return;
    }

    res.json({
      success: true,
      data: syncState,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Update room sync state
 */
export const updateRoomSyncState = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw createAppError('请先登录', 401, 'AUTH_REQUIRED');
    }

    const roomId = req.params['roomId'] as string | undefined;
    if (!roomId) {
      throw createAppError('缺少房间 ID', 400, 'MISSING_ROOM_ID');
    }

    const { playbackTime, isPlaying, videoUrl } = req.body;

    // Verify room exists
    await roomService.getRoomById(roomId);

    const syncState = {
      playbackTime: playbackTime ?? 0,
      isPlaying: isPlaying ?? false,
      lastSyncAt: Date.now(),
      videoUrl: videoUrl || '',
    };

    await roomService.updateSyncState(roomId, syncState);

    res.json({
      success: true,
      data: syncState,
    });
  } catch (err) {
    next(err);
  }
};