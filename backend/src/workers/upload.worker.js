import { uploadQueue } from '../services/queue.service.js';
import { immichService } from '../services/immich.service.js';
import { googlePhotosService } from '../services/google-photos.service.js';
import { getPool } from '../db/index.js';
import { logger } from '../utils/logger.js';

export function initializeUploadWorker() {
  uploadQueue.process('upload-batch', async (job) => {
    const { photos, googleTokens } = job.data;
    const jobId = job.id;
    
    logger.info(`Starting upload job ${jobId} with ${photos.length} photos`);
    
    await updateJobStatus(jobId, 'active', photos.length);
    
    googlePhotosService.setCredentials(googleTokens);
    
    let processed = 0;
    let errors = 0;
    const logs = [];
    
    for (const photo of photos) {
      try {
        const assetDetails = await immichService.getAssetById(photo.id);
        
        const fileStream = await immichService.downloadAsset(photo.id);
        
        const uploadResult = await googlePhotosService.uploadPhoto(
          fileStream,
          assetDetails.originalFileName,
          assetDetails.originalMimeType
        );
        
        await immichService.markAsUploaded(
          photo.id,
          uploadResult.id,
          assetDetails.exifInfo?.fileSizeInByte || 0,
          assetDetails.originalFileName,
          assetDetails.originalMimeType
        );
        
        processed++;
        logs.push(`✓ Uploaded ${assetDetails.originalFileName}`);
        
        await job.progress(Math.floor((processed / photos.length) * 100));
        await updateJobProgress(jobId, processed, errors, logs);
        
      } catch (error) {
        errors++;
        logs.push(`✗ Failed to upload ${photo.originalFileName}: ${error.message}`);
        logger.error(`Failed to upload photo ${photo.id}:`, error);
        
        await updateJobProgress(jobId, processed, errors, logs);
      }
    }
    
    const status = errors === 0 ? 'completed' : 'completed_with_errors';
    await updateJobStatus(jobId, status, photos.length, processed, errors, logs);
    
    logger.info(`Completed upload job ${jobId}: ${processed} successful, ${errors} errors`);
    
    return { processed, errors, total: photos.length };
  });
}

async function updateJobStatus(jobId, status, totalPhotos = 0, processed = 0, errors = 0, logs = []) {
  const now = status === 'active' ? 'started_at' : 'completed_at';
  
  await getPool().query(
    `UPDATE jobs 
     SET status = $1, 
         photos_count = $2, 
         processed_count = $3, 
         error_count = $4,
         logs = $5,
         ${now} = CURRENT_TIMESTAMP
     WHERE id = $6`,
    [status, totalPhotos, processed, errors, logs, jobId]
  );
}

async function updateJobProgress(jobId, processed, errors, logs) {
  await getPool().query(
    `UPDATE jobs 
     SET processed_count = $1, 
         error_count = $2,
         logs = $3
     WHERE id = $4`,
    [processed, errors, logs, jobId]
  );
}