import Bull from 'bull';
import { logger } from '../utils/logger.js';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

export const uploadQueue = new Bull('photo-upload', REDIS_URL, {
  defaultJobOptions: {
    removeOnComplete: false,
    removeOnFail: false,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000
    }
  }
});

uploadQueue.on('error', (error) => {
  logger.error('Queue error:', error);
});

uploadQueue.on('failed', (job, err) => {
  logger.error(`Job ${job.id} failed:`, err.message);
});

export async function addUploadJob(photos, googleTokens) {
  try {
    const job = await uploadQueue.add('upload-batch', {
      photos,
      googleTokens,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`Created upload job ${job.id} with ${photos.length} photos`);
    return job;
  } catch (error) {
    logger.error('Failed to add upload job:', error);
    throw error;
  }
}

export async function getJobStatus(jobId) {
  try {
    const job = await uploadQueue.getJob(jobId);
    if (!job) return null;
    
    const state = await job.getState();
    const progress = job.progress();
    
    return {
      id: job.id,
      state,
      progress,
      data: job.data,
      failedReason: job.failedReason,
      finishedOn: job.finishedOn,
      processedOn: job.processedOn
    };
  } catch (error) {
    logger.error('Failed to get job status:', error);
    throw error;
  }
}

export async function getJobs(types = ['waiting', 'active', 'completed', 'failed']) {
  try {
    const jobs = await uploadQueue.getJobs(types);
    return jobs.map(job => ({
      id: job.id,
      data: job.data,
      progress: job.progress(),
      attemptsMade: job.attemptsMade,
      finishedOn: job.finishedOn,
      processedOn: job.processedOn,
      failedReason: job.failedReason
    }));
  } catch (error) {
    logger.error('Failed to get jobs:', error);
    throw error;
  }
}