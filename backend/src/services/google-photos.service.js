import { google } from 'googleapis';
import { logger } from '../utils/logger.js';
import axios from 'axios';

export class GooglePhotosService {
  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );
  }

  getAuthUrl() {
    const scopes = ['https://www.googleapis.com/auth/photoslibrary'];
    
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });
  }

  async getTokenFromCode(code) {
    try {
      const { tokens } = await this.oauth2Client.getToken(code);
      this.oauth2Client.setCredentials(tokens);
      return tokens;
    } catch (error) {
      logger.error('Failed to get token from code:', error.message);
      throw error;
    }
  }

  setCredentials(tokens) {
    this.oauth2Client.setCredentials(tokens);
  }

  async refreshAccessToken(refreshToken) {
    try {
      this.oauth2Client.setCredentials({ refresh_token: refreshToken });
      const { credentials } = await this.oauth2Client.refreshAccessToken();
      return credentials;
    } catch (error) {
      logger.error('Failed to refresh access token:', error.message);
      throw error;
    }
  }

  async uploadPhoto(fileStream, fileName, mimeType) {
    try {
      const accessToken = this.oauth2Client.credentials.access_token;
      
      const uploadToken = await this.uploadBytes(fileStream, mimeType, accessToken);
      
      const mediaItem = await this.createMediaItem(uploadToken, fileName, accessToken);
      
      return mediaItem;
    } catch (error) {
      logger.error('Failed to upload photo to Google Photos:', error.message);
      throw error;
    }
  }

  async uploadBytes(fileStream, mimeType, accessToken) {
    try {
      const chunks = [];
      for await (const chunk of fileStream) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);

      const response = await axios.post(
        'https://photoslibrary.googleapis.com/v1/uploads',
        buffer,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/octet-stream',
            'X-Goog-Upload-Content-Type': mimeType,
            'X-Goog-Upload-Protocol': 'raw'
          }
        }
      );

      return response.data;
    } catch (error) {
      logger.error('Failed to upload bytes:', error.message);
      throw error;
    }
  }

  async createMediaItem(uploadToken, fileName, accessToken) {
    try {
      const response = await axios.post(
        'https://photoslibrary.googleapis.com/v1/mediaItems:batchCreate',
        {
          newMediaItems: [{
            description: `Uploaded from Immich: ${fileName}`,
            simpleMediaItem: {
              fileName: fileName,
              uploadToken: uploadToken
            }
          }]
        },
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.newMediaItemResults[0].mediaItem;
    } catch (error) {
      logger.error('Failed to create media item:', error.message);
      throw error;
    }
  }

  async listAlbums() {
    try {
      const photos = google.photoslibrary({ version: 'v1', auth: this.oauth2Client });
      const response = await photos.albums.list({
        pageSize: 50
      });
      
      return response.data.albums || [];
    } catch (error) {
      logger.error('Failed to list albums:', error.message);
      throw error;
    }
  }

  async createAlbum(title) {
    try {
      const photos = google.photoslibrary({ version: 'v1', auth: this.oauth2Client });
      const response = await photos.albums.create({
        requestBody: {
          album: { title }
        }
      });
      
      return response.data;
    } catch (error) {
      logger.error('Failed to create album:', error.message);
      throw error;
    }
  }
}

export const googlePhotosService = new GooglePhotosService();