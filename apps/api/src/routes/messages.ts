import { Router } from 'express';
import { sendMessage, getMessages } from '../controllers/messageController.js';
import { authenticateToken } from '../middleware/auth.js';

// mergeParams: true so :roomId is accessible from the parent mount path
const router: Router = Router({ mergeParams: true });

// POST /api/rooms/:roomId/messages - Send a chat message
router.post('/', authenticateToken, sendMessage);

// GET /api/rooms/:roomId/messages?since=<ms> - Get messages since a timestamp
router.get('/', authenticateToken, getMessages);

export default router;
