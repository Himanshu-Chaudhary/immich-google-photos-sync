import { immichService } from '../services/immich.service.js';
import { getPool } from '../db/index.js';
import { z } from 'zod';

const scanSchema = z.object({
  maxPhotoSize: z.number().positive().optional(),
  maxVideoSize: z.number().positive().optional()
});

export async function photosRoutes(app) {
  app.get('/scan', async (request, reply) => {
    try {
      const settings = await getSettings();
      const maxPhotoSize = parseInt(request.query.maxPhotoSize || settings.max_photo_size);
      const maxVideoSize = parseInt(request.query.maxVideoSize || settings.max_video_size);
      
      const validation = await immichService.validateConnection();
      if (!validation.success) {
        return reply.code(500).send({ error: 'Failed to connect to Immich server' });
      }
      
      const unuploadedAssets = await immichService.getUnuploadedAssets(maxPhotoSize, maxVideoSize);
      
      const photos = unuploadedAssets.map(asset => ({
        id: asset.id,
        fileName: asset.originalFileName,
        fileSize: asset.exifInfo?.fileSizeInByte || 0,
        mimeType: asset.originalMimeType,
        type: asset.type,
        createdAt: asset.fileCreatedAt,
        thumbnailUrl: `/api/photos/${asset.id}/thumbnail`,
        width: asset.exifInfo?.exifImageWidth,
        height: asset.exifInfo?.exifImageHeight,
        location: asset.exifInfo?.city && asset.exifInfo?.country ? 
          `${asset.exifInfo.city}, ${asset.exifInfo.country}` : null
      }));
      
      return {
        total: photos.length,
        photos,
        settings: {
          maxPhotoSize,
          maxVideoSize
        }
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to scan photos' });
    }
  });
  
  app.get('/uploaded', async (request, reply) => {
    try {
      const result = await getPool().query(
        `SELECT * FROM uploaded_photos 
         ORDER BY uploaded_at DESC 
         LIMIT 100`
      );
      
      return {
        total: result.rowCount,
        photos: result.rows
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch uploaded photos' });
    }
  });
  
  app.get('/:assetId/thumbnail', async (request, reply) => {
    try {
      const { assetId } = request.params;
      const stream = await immichService.axiosInstance.get(
        `/assets/${assetId}/thumbnail`,
        { responseType: 'stream' }
      );
      
      reply.type(stream.headers['content-type']);
      return stream.data;
    } catch (error) {
      request.log.error(error);
      return reply.code(404).send({ error: 'Thumbnail not found' });
    }
  });
}

async function getSettings() {
  const result = await getPool().query('SELECT key, value FROM settings');
  const settings = {};
  result.rows.forEach(row => {
    settings[row.key] = row.value;
  });
  return settings;
}