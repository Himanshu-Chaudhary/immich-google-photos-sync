import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeDatabase } from './db/index.js';
import { registerRoutes } from './api/index.js';
import { initializeWorkers } from './workers/index.js';
import { logger } from './utils/logger.js';
import { initializeScheduler } from './utils/scheduler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../../.env') });
console.log('DATABASE_URL:', process.env.DATABASE_URL);

const app = Fastify({
  logger: false
});

async function start() {
  try {
    await app.register(cors, {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      credentials: true
    });

    await app.register(multipart);
    await app.register(websocket);

    await initializeDatabase();
    
    registerRoutes(app);
    
    await initializeWorkers();
    
    await initializeScheduler();

    const port = process.env.PORT || 3000;
    await app.listen({ port, host: '0.0.0.0' });
    
    logger.info(`Server running on port ${port}`);
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();