import { Response, NextFunction } from 'express';
import * as roomService from '../services/roomService.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { createAppError } from '../middleware/errorHandler.js';
import {
  isMemoryMode,
  memoryAddMessage,
  memoryGetMessagesSince,
  memoryFindUserById,
} from '../db/memory.js';

/**
 * Send a chat message to a room.
 * POST /api/rooms/:roomId/messages
 */
export const sendMessage = async (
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

    const { content } = req.body || {};
    if (!content || typeof content !== 'string' || !content.trim()) {
      throw createAppError('消息内容不能为空', 400, 'MISSING_FIELDS');
    }

    // Verify room exists (will throw 404 if not)
    await roomService.getRoomById(roomId);

    if (isMemoryMode()) {
      const user = memoryFindUserById(req.user.userId);
      const username = user?.username || req.user.username || `用户${req.user.userId.slice(0, 6)}`;
      const msg = memoryAddMessage(roomId, req.user.userId, username, content.trim());

      res.status(201).json({
        success: true,
        data: msg,
      });
      return;
    }

    // Non-memory mode fallback: echo back without persistence
    // (DB schema for messages is not part of this feature scope)
    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      roomId,
      userId: req.user.userId,
      username: req.user.username,
      content: content.trim(),
      timestamp: Date.now(),
    };

    res.status(201).json({
      success: true,
      data: msg,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get messages of a room since a given timestamp.
 * GET /api/rooms/:roomId/messages?since=<ms>
 */
export const getMessages = async (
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

    const sinceRaw = (req.query['since'] as string | undefined) ?? '0';
    const since = parseInt(sinceRaw, 10) || 0;

    // Verify room exists
    await roomService.getRoomById(roomId);

    if (isMemoryMode()) {
      const items = memoryGetMessagesSince(roomId, since);
      res.json({
        success: true,
        data: { items },
      });
      return;
    }

    // Non-memory mode: empty list (no DB-backed persistence in this feature)
    res.json({
      success: true,
      data: { items: [] },
    });
  } catch (err) {
    next(err);
  }
};
