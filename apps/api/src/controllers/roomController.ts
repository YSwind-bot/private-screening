import { Request, Response, NextFunction } from 'express';
import * as roomService from '../services/roomService.js';
import { genTRTCUserSig } from '../utils/userSig.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { createAppError } from '../middleware/errorHandler.js';

/**
 * Create a new room
 */
export const createRoom = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw createAppError('请先登录', 401, 'AUTH_REQUIRED');
    }

    const { name, maxMembers } = req.body;

    if (!name) {
      throw createAppError('房间名称不能为空', 400, 'MISSING_FIELDS');
    }

    const result = await roomService.createRoom(
      name,
      req.user.userId,
      maxMembers || 10,
      req.user.username
    );

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * List all active rooms
 */
export const listRooms = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt((req.query['page'] as string | undefined) || '1', 10);
    const limit = parseInt((req.query['limit'] as string | undefined) || '20', 10);

    const result = await roomService.listRooms(page, limit);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get room detail
 */
export const getRoomDetail = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const roomId = req.params['roomId'] as string | undefined;
    if (!roomId) {
      throw createAppError('缺少房间 ID', 400, 'MISSING_ROOM_ID');
    }
    const result = await roomService.getRoomById(roomId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Join a room
 */
export const joinRoom = async (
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
    const result = await roomService.joinRoom(roomId, req.user.userId, req.user.username);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Leave a room
 */
export const leaveRoom = async (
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
    const result = await roomService.leaveRoom(roomId, req.user.userId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Kick a member from the room
 */
export const kickMember = async (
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
    const { userId: targetUserId } = req.body;

    if (!targetUserId) {
      throw createAppError('需要指定要踢出的用户', 400, 'MISSING_FIELDS');
    }

    const result = await roomService.kickMember(roomId, req.user.userId, targetUserId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Delete a room (owner only)
 */
export const deleteRoom = async (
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
    const result = await roomService.deleteRoom(roomId, req.user.userId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get all members of a room
 */
export const getRoomMembers = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const roomId = req.params['roomId'] as string | undefined;
    if (!roomId) {
      throw createAppError('缺少房间 ID', 400, 'MISSING_ROOM_ID');
    }

    const members = await roomService.getRoomMembers(roomId);

    res.json({
      success: true,
      data: { items: members },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get TRTC token for the room
 */
export const getTRTCToken = async (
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

    const trtcResult = genTRTCUserSig(req.user.userId);

    res.json({
      success: true,
      data: {
        appId: trtcResult.appId,
        userId: trtcResult.userId,
        userSig: trtcResult.userSig,
        roomId,
      },
    });
  } catch (err) {
    next(err);
  }
};