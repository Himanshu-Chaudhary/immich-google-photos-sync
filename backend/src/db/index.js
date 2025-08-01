import pg from 'pg';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

let pool;

export function getPool() {
  if (!pool) {
    console.log('Creating pool with DATABASE_URL:', process.env.DATABASE_URL);
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }
  return pool;
}

export async function initializeDatabase() {
  try {
    const dbPool = getPool();
    await dbPool.query(`
      CREATE TABLE IF NOT EXISTS uploaded_photos (
        id SERIAL PRIMARY KEY,
        immich_id VARCHAR(255) UNIQUE NOT NULL,
        google_photo_id VARCHAR(255),
        file_size BIGINT NOT NULL,
        file_name VARCHAR(512),
        mime_type VARCHAR(100),
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS jobs (
        id SERIAL PRIMARY KEY,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        type VARCHAR(50) NOT NULL,
        photos_count INTEGER DEFAULT 0,
        processed_count INTEGER DEFAULT 0,
        error_count INTEGER DEFAULT 0,
        data JSONB,
        logs TEXT[],
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        started_at TIMESTAMP,
        completed_at TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_uploaded_photos_immich_id ON uploaded_photos(immich_id);
      CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
      CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);
    `);

    await initializeDefaultSettings();
    
    logger.info('Database initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize database:', error);
    throw error;
  }
}

async function initializeDefaultSettings() {
  const defaultSettings = [
    { key: 'max_photo_size', value: process.env.DEFAULT_MAX_PHOTO_SIZE || '10485760' },
    { key: 'max_video_size', value: process.env.DEFAULT_MAX_VIDEO_SIZE || '104857600' },
    { key: 'auto_sync_enabled', value: process.env.AUTO_SYNC_ENABLED || 'false' },
    { key: 'auto_sync_interval', value: process.env.AUTO_SYNC_INTERVAL || '3600000' }
  ];

  for (const setting of defaultSettings) {
    const dbPool = getPool();
    await dbPool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2) 
       ON CONFLICT (key) DO NOTHING`,
      [setting.key, setting.value]
    );
  }
}