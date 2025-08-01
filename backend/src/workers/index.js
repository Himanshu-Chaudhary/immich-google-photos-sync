import { initializeUploadWorker } from './upload.worker.js';
import { logger } from '../utils/logger.js';

export async function initializeWorkers() {
  try {
    initializeUploadWorker();
    logger.info('Workers initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize workers:', error);
    throw error;
  }
}