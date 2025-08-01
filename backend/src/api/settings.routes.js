import { getPool } from '../db/index.js';
import { z } from 'zod';

const settingsSchema = z.object({
  max_photo_size: z.number().positive().optional(),
  max_video_size: z.number().positive().optional(),
  auto_sync_enabled: z.boolean().optional(),
  auto_sync_interval: z.number().positive().optional(),
  immich_api_url: z.string().url().optional(),
  immich_api_key: z.string().optional()
});

import { immichService } from '../services/immich.service.js';

export async function settingsRoutes(app) {
  app.get('/', async (request, reply) => {
    try {
      const result = await getPool().query(
        `SELECT key, value FROM settings 
         WHERE key IN ('max_photo_size', 'max_video_size', 'auto_sync_enabled', 'auto_sync_interval', 'immich_api_url', 'immich_api_key')`
      );
      
      const settings = {};
      result.rows.forEach(row => {
        if (row.key === 'max_photo_size' || row.key === 'max_video_size' || row.key === 'auto_sync_interval') {
          settings[row.key] = parseInt(row.value);
        } else if (row.key === 'auto_sync_enabled') {
          settings[row.key] = row.value === 'true';
        } else {
          settings[row.key] = row.value;
        }
      });
      
      // Add default values from environment if not in database
      if (!settings.immich_api_url) {
        settings.immich_api_url = process.env.IMMICH_API_URL || '';
      }
      if (!settings.immich_api_key) {
        settings.immich_api_key = process.env.IMMICH_API_KEY || '';
      }
      
      return settings;
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch settings' });
    }
  });
  
  app.put('/', async (request, reply) => {
    try {
      const validatedData = settingsSchema.parse(request.body);
      
      for (const [key, value] of Object.entries(validatedData)) {
        await getPool().query(
          `UPDATE settings 
           SET value = $1, updated_at = CURRENT_TIMESTAMP 
           WHERE key = $2`,
          [value.toString(), key]
        );
      }
      
      return { success: true, updated: Object.keys(validatedData) };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({ error: 'Invalid settings', details: error.errors });
      }
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to update settings' });
    }
  });
  
  app.post('/test-immich', async (request, reply) => {
    try {
      const { immich_api_url, immich_api_key } = request.body;
      
      // Temporarily update immich service configuration
      const originalUrl = immichService.apiUrl;
      const originalKey = immichService.apiKey;
      
      immichService.apiUrl = immich_api_url;
      immichService.apiKey = immich_api_key;
      immichService.axiosInstance.defaults.baseURL = immich_api_url;
      immichService.axiosInstance.defaults.headers['x-api-key'] = immich_api_key;
      
      const result = await immichService.validateConnection();
      
      // Restore original configuration
      immichService.apiUrl = originalUrl;
      immichService.apiKey = originalKey;
      immichService.axiosInstance.defaults.baseURL = originalUrl;
      immichService.axiosInstance.defaults.headers['x-api-key'] = originalKey;
      
      if (result.success) {
        return { success: true, user: result.user };
      } else {
        return reply.code(400).send({ success: false, error: result.error });
      }
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to test Immich connection' });
    }
  });
}