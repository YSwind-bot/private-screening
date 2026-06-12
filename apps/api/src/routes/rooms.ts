import { Router } from 'express';
import {
  createRoom,
  listRooms,
  getRoomDetail,
  joinRoom,
  leaveRoom,
  kickMember,
  deleteRoom,
  getTRTCToken,
  getRoomMembers,
} from '../controllers/roomController.js';
import { authenticateToken } from '../middleware/auth.js';

const router: Router = Router();

// POST /api/rooms - Create a new room
router.post('/', authenticateToken, createRoom);

// GET /api/rooms - List all rooms
router.get('/', listRooms);

// GET /api/rooms/:roomId - Get room detail
router.get('/:roomId', getRoomDetail);

// POST /api/rooms/:roomId/join - Join a room
router.post('/:roomId/join', authenticateToken, joinRoom);

// POST /api/rooms/:roomId/leave - Leave a room
router.post('/:roomId/leave', authenticateToken, leaveRoom);

// POST /api/rooms/:roomId/kick - Kick a member
router.post('/:roomId/kick', authenticateToken, kickMember);

// DELETE /api/rooms/:roomId - Delete a room
router.delete('/:roomId', authenticateToken, deleteRoom);

// GET /api/rooms/:roomId/trtc-token - Get TRTC token
router.get('/:roomId/trtc-token', authenticateToken, getTRTCToken);

// GET /api/rooms/:roomId/members - List members of a room
router.get('/:roomId/members', authenticateToken, getRoomMembers);

export default router;