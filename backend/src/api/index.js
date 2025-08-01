import { authRoutes } from './auth.routes.js';
import { photosRoutes } from './photos.routes.js';
import { settingsRoutes } from './settings.routes.js';
import { jobsRoutes } from './jobs.routes.js';

export function registerRoutes(app) {
  app.register(authRoutes, { prefix: '/api/auth' });
  app.register(photosRoutes, { prefix: '/api/photos' });
  app.register(settingsRoutes, { prefix: '/api/settings' });
  app.register(jobsRoutes, { prefix: '/api/jobs' });
  
  app.get('/api/health', async (request, reply) => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });
}