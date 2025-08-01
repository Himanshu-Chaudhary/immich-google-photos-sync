import cron from 'node-cron';
import { getPool } from '../db/index.js';
import { immichService } from '../services/immich.service.js';
import { addUploadJob } from '../services/queue.service.js';
import { logger } from './logger.js';

let autoSyncTask = null;

export async function initializeScheduler() {
  const settings = await getSettings();
  
  if (settings.auto_sync_enabled === 'true') {
    startAutoSync(parseInt(settings.auto_sync_interval));
  }
}

export async function startAutoSync(intervalMs) {
  if (autoSyncTask) {
    autoSyncTask.stop();
  }
  
  const intervalMinutes = Math.floor(intervalMs / 60000);
  const cronExpression = `*/${intervalMinutes} * * * *`;
  
  autoSyncTask = cron.schedule(cronExpression, async () => {
    logger.info('Running auto-sync task');
    
    try {
      const settings = await getSettings();
      const maxPhotoSize = parseInt(settings.max_photo_size);
      const maxVideoSize = parseInt(settings.max_video_size);
      
      const tokenResult = await getPool().query(
        `SELECT value FROM settings WHERE key = 'google_tokens'`
      );
      
      if (tokenResult.rows.length === 0) {
        logger.warn('Auto-sync skipped: Google Photos not authenticated');
        return;
      }
      
      const googleTokens = JSON.parse(tokenResult.rows[0].value);
      
      const unuploadedAssets = await immichService.getUnuploadedAssets(maxPhotoSize, maxVideoSize);
      
      if (unuploadedAssets.length === 0) {
        logger.info('Auto-sync: No new photos to upload');
        return;
      }
      
      const photos = unuploadedAssets.map(asset => ({
        id: asset.id,
        fileName: asset.originalFileName,
        fileSize: asset.exifInfo?.fileSizeInByte || 0,
        mimeType: asset.originalMimeType
      }));
      
      const dbJob = await getPool().query(
        `INSERT INTO jobs (type, status, photos_count, data) 
         VALUES ('auto-sync', 'pending', $1, $2) 
         RETURNING id`,
        [photos.length, JSON.stringify(photos)]
      );
      
      const job = await addUploadJob(photos, googleTokens);
      
      await getPool().query(
        `UPDATE jobs SET data = jsonb_set(data, '{queueJobId}', $1) WHERE id = $2`,
        [JSON.stringify(job.id.toString()), dbJob.rows[0].id]
      );
      
      logger.info(`Auto-sync created job ${dbJob.rows[0].id} with ${photos.length} photos`);
      
    } catch (error) {
      logger.error('Auto-sync failed:', error);
    }
  });
  
  autoSyncTask.start();
  logger.info(`Auto-sync started with interval: ${intervalMinutes} minutes`);
}

export function stopAutoSync() {
  if (autoSyncTask) {
    autoSyncTask.stop();
    autoSyncTask = null;
    logger.info('Auto-sync stopped');
  }
}

async function getSettings() {
  const result = await getPool().query('SELECT key, value FROM settings');
  const settings = {};
  result.rows.forEach(row => {
    settings[row.key] = row.value;
  });
  return settings;
}