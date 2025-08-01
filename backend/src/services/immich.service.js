import axios from 'axios';
import { logger } from '../utils/logger.js';
import { getPool } from '../db/index.js';

export class ImmichService {
  constructor() {
    this.apiUrl = process.env.IMMICH_API_URL;
    this.apiKey = process.env.IMMICH_API_KEY;
    this.axiosInstance = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'x-api-key': this.apiKey
      }
    });
  }

  async validateConnection() {
    try {
      const response = await this.axiosInstance.get('/users/me');
      return { success: true, user: response.data };
    } catch (error) {
      logger.error('Failed to validate Immich connection:', error.message);
      return { success: false, error: error.message };
    }
  }

  async getAssets(options = {}) {
    try {
      const { take = 250, skip = 0 } = options;
      
      const response = await this.axiosInstance.post('/search/metadata', {
        take,
        skip,
        order: 'desc',
        withArchived: false,
        withDeleted: false,
        withExif: true
      });

      return response.data.assets.items || [];
    } catch (error) {
      logger.error('Failed to fetch assets from Immich:', error.message);
      throw error;
    }
  }

  async getUnuploadedAssets(maxPhotoSize, maxVideoSize) {
    try {
      const uploadedPhotos = await this.getUploadedPhotoIds();
      const allAssets = [];
      let skip = 0;
      const take = 250;

      while (true) {
        const assets = await this.getAssets({ take, skip });
        
        if (assets.length === 0) break;
        
        const filteredAssets = assets.filter(asset => {
          if (uploadedPhotos.has(asset.id)) return false;
          
          const fileSize = asset.exifInfo?.fileSizeInByte || 0;
          const isVideo = asset.type === 'VIDEO';
          const maxSize = isVideo ? maxVideoSize : maxPhotoSize;
          
          return fileSize <= maxSize;
        });

        allAssets.push(...filteredAssets);
        skip += take;
        
        if (assets.length < take) break;
      }

      return allAssets;
    } catch (error) {
      logger.error('Failed to get unuploaded assets:', error.message);
      throw error;
    }
  }

  async getAssetById(assetId) {
    try {
      const response = await this.axiosInstance.get(`/assets/${assetId}`);
      return response.data;
    } catch (error) {
      logger.error(`Failed to fetch asset ${assetId}:`, error.message);
      throw error;
    }
  }

  async downloadAsset(assetId) {
    try {
      const response = await this.axiosInstance.get(`/assets/${assetId}/original`, {
        responseType: 'stream'
      });
      return response.data;
    } catch (error) {
      logger.error(`Failed to download asset ${assetId}:`, error.message);
      throw error;
    }
  }

  async getUploadedPhotoIds() {
    const result = await getPool().query('SELECT immich_id FROM uploaded_photos');
    return new Set(result.rows.map(row => row.immich_id));
  }

  async markAsUploaded(assetId, googlePhotoId, fileSize, fileName, mimeType) {
    await getPool().query(
      `INSERT INTO uploaded_photos (immich_id, google_photo_id, file_size, file_name, mime_type)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (immich_id) DO UPDATE
       SET google_photo_id = $2, uploaded_at = CURRENT_TIMESTAMP`,
      [assetId, googlePhotoId, fileSize, fileName, mimeType]
    );
  }
}

export const immichService = new ImmichService();