import { immichService } from '../services/immich.service.js';
import { simpleImmichService } from '../services/immich-simple.service.js';
import { getPool } from '../db/index.js';
import { z } from 'zod';

const scanSchema = z.object({
  maxPhotoSize: z.number().positive().optional(),
  maxVideoSize: z.number().positive().optional()
});

export async function photosRoutes(app) {
  // SSE endpoint for real-time scan progress
  app.get('/scan-progress', async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': process.env.FRONTEND_URL || 'http://localhost:5173'
    });

    const sendProgress = (data) => {
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    request.raw.on('close', () => {
      reply.raw.end();
    });

    // Store SSE connection for use in scan endpoint
    request.server.scanProgress = sendProgress;
  });
  app.get('/scan', async (request, reply) => {
    try {
      request.log.info('Starting photo scan...');
      const settings = await getSettings();
      const maxPhotoSize = parseInt(request.query.maxPhotoSize || settings.max_photo_size || process.env.DEFAULT_MAX_PHOTO_SIZE);
      const maxVideoSize = parseInt(request.query.maxVideoSize || settings.max_video_size || process.env.DEFAULT_MAX_VIDEO_SIZE);
      
      request.log.info('Settings loaded:', { maxPhotoSize, maxVideoSize });
      
      // Validate Immich connection
      const validation = await immichService.validateConnection();
      if (!validation.success) {
        request.log.error('Immich connection failed:', validation.error);
        return reply.code(500).send({ error: 'Failed to connect to Immich server: ' + validation.error });
      }
      
      // Get total asset count and other stats
      const stats = await immichService.getLibraryStats();
      const uploadedCount = await getUploadedCount();
      
      // Get unuploaded assets with progress tracking
      const unuploadedAssets = await immichService.getUnuploadedAssetsWithProgress(
        maxPhotoSize, 
        maxVideoSize,
        request.server.scanProgress
      );
      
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
      
      // Calculate statistics
      const photoCount = photos.filter(p => p.type === 'IMAGE').length;
      const videoCount = photos.filter(p => p.type === 'VIDEO').length;
      const totalSize = photos.reduce((sum, p) => sum + p.fileSize, 0);
      
      return {
        total: photos.length,
        photos: photos.slice(0, 100), // Return first 100, load more on demand
        statistics: {
          totalImmichAssets: stats.totalAssets || 0,
          totalImmichSize: stats.totalSize || 0,
          uploadedCount,
          newPhotosCount: photoCount,
          newVideosCount: videoCount,
          newTotalSize: totalSize,
          filteredBySize: stats.filteredCount || 0
        },
        settings: {
          maxPhotoSize,
          maxVideoSize
        },
        hasMore: photos.length > 100
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to scan photos' });
    }
  });
  
  // Get more photos for infinite scroll
  app.get('/scan/more', async (request, reply) => {
    try {
      const { offset = 0, limit = 100 } = request.query;
      const settings = await getSettings();
      const maxPhotoSize = parseInt(request.query.maxPhotoSize || settings.max_photo_size);
      const maxVideoSize = parseInt(request.query.maxVideoSize || settings.max_video_size);
      
      // This would need to be cached from initial scan
      // For now, we'll re-scan but in production, store scan results temporarily
      const unuploadedAssets = await immichService.getUnuploadedAssets(maxPhotoSize, maxVideoSize);
      
      const photos = unuploadedAssets.slice(offset, offset + limit).map(asset => ({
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
        photos,
        hasMore: offset + limit < unuploadedAssets.length
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to load more photos' });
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
      
      // TEMPORARY: Return a placeholder image for mock assets
      if (assetId.startsWith('mock-asset-')) {
        // Generate a simple colored rectangle as placeholder
        const colors = ['FF6B6B', '4ECDC4', '45B7D1', 'FFA07A', '98D8C8'];
        const color = colors[parseInt(assetId.split('-')[2]) % colors.length];
        
        const svg = `<svg width="300" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="300" height="300" fill="#${color}"/>
          <text x="150" y="150" font-family="Arial" font-size="20" fill="white" text-anchor="middle" dominant-baseline="middle">
            ${assetId.includes('video') ? 'Video' : 'Photo'} ${assetId.split('-')[2]}
          </text>
        </svg>`;
        
        reply.type('image/svg+xml');
        return svg;
      }
      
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

async function getUploadedCount() {
  const result = await getPool().query('SELECT COUNT(*) as count FROM uploaded_photos');
  return parseInt(result.rows[0].count);
}