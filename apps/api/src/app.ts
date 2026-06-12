import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import roomRoutes from './routes/rooms.js';
import syncRoutes from './routes/sync.js';
import messageRoutes from './routes/messages.js';

export const createApp = (): express.Express => {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // Register route modules
  app.use('/api/auth', authRoutes);
  app.use('/api/rooms/:roomId/messages', messageRoutes);
  app.use('/api/rooms', roomRoutes);
  app.use('/api/sync', syncRoutes);

  // 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Not Found',
      },
    });
  });

  // Global error handler (must be last)
  app.use(errorHandler);

  return app;
};

// Default export: pre-created app instance for serverless usage
const app = createApp();
export default app;