import 'dotenv/config';
import express from 'express';
import { createApp } from './app.js';

const PORT = parseInt(process.env['PORT'] || '3000', 10);

const app: express.Express = createApp();

app.listen(PORT, () => {
  console.log(`[private-screening] API server running on http://localhost:${PORT}`);
  console.log(`[private-screening] Environment: ${process.env['NODE_ENV'] || 'development'}`);
  console.log(`[private-screening] Database mode: ${process.env['USE_MEMORY_DB'] === 'true' ? 'MEMORY' : 'POSTGRES+REDIS'}`);
});

export default app;