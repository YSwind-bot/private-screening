import { Router } from 'express';
import { ntpSync, getRoomSyncState, updateRoomSyncState } from '../controllers/syncController.js';
import { authenticateToken } from '../middleware/auth.js';

const router: Router = Router();

// GET /api/sync/ntp-sync - NTP time synchronization
router.get('/ntp-sync', ntpSync);

// GET /api/sync/rooms/:roomId/state - Get room sync state
router.get('/rooms/:roomId/state', authenticateToken, getRoomSyncState);

// PUT /api/sync/rooms/:roomId/state - Update room sync state
router.put('/rooms/:roomId/state', authenticateToken, updateRoomSyncState);

export default router;