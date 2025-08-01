import { getPool } from '../db/index.js';
import { addUploadJob, getJobStatus } from '../services/queue.service.js';
import { z } from 'zod';

const createJobSchema = z.object({
  photos: z.array(z.object({
    id: z.string(),
    fileName: z.string(),
    fileSize: z.number(),
    mimeType: z.string()
  })).min(1)
});

export async function jobsRoutes(app) {
  app.post('/', async (request, reply) => {
    try {
      const validatedData = createJobSchema.parse(request.body);
      
      const tokenResult = await getPool().query(
        `SELECT value FROM settings WHERE key = 'google_tokens'`
      );
      
      if (tokenResult.rows.length === 0) {
        return reply.code(401).send({ error: 'Google Photos not authenticated' });
      }
      
      const googleTokens = JSON.parse(tokenResult.rows[0].value);
      
      const dbJob = await getPool().query(
        `INSERT INTO jobs (type, status, photos_count, data) 
         VALUES ('upload', 'pending', $1, $2) 
         RETURNING id`,
        [validatedData.photos.length, JSON.stringify(validatedData.photos)]
      );
      
      const job = await addUploadJob(validatedData.photos, googleTokens);
      
      await getPool().query(
        `UPDATE jobs SET data = jsonb_set(data, '{queueJobId}', $1) WHERE id = $2`,
        [JSON.stringify(job.id.toString()), dbJob.rows[0].id]
      );
      
      return {
        id: dbJob.rows[0].id,
        queueJobId: job.id,
        status: 'pending',
        photosCount: validatedData.photos.length
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({ error: 'Invalid request', details: error.errors });
      }
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to create job' });
    }
  });
  
  app.get('/', async (request, reply) => {
    try {
      const { status, limit = 50, offset = 0 } = request.query;
      
      let query = 'SELECT * FROM jobs';
      const params = [];
      
      if (status) {
        query += ' WHERE status = $1';
        params.push(status);
      }
      
      query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
      params.push(limit, offset);
      
      const result = await getPool().query(query, params);
      
      const jobs = result.rows.map(row => ({
        id: row.id,
        type: row.type,
        status: row.status,
        photosCount: row.photos_count,
        processedCount: row.processed_count,
        errorCount: row.error_count,
        createdAt: row.created_at,
        startedAt: row.started_at,
        completedAt: row.completed_at,
        logs: row.logs || []
      }));
      
      return {
        jobs,
        total: result.rowCount,
        limit: parseInt(limit),
        offset: parseInt(offset)
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch jobs' });
    }
  });
  
  app.get('/:jobId', async (request, reply) => {
    try {
      const { jobId } = request.params;
      
      const result = await getPool().query('SELECT * FROM jobs WHERE id = $1', [jobId]);
      
      if (result.rows.length === 0) {
        return reply.code(404).send({ error: 'Job not found' });
      }
      
      const job = result.rows[0];
      
      if (job.data && job.data.queueJobId) {
        const queueStatus = await getJobStatus(job.data.queueJobId);
        if (queueStatus) {
          job.queueStatus = queueStatus;
        }
      }
      
      return {
        id: job.id,
        type: job.type,
        status: job.status,
        photosCount: job.photos_count,
        processedCount: job.processed_count,
        errorCount: job.error_count,
        createdAt: job.created_at,
        startedAt: job.started_at,
        completedAt: job.completed_at,
        logs: job.logs || [],
        queueStatus: job.queueStatus
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch job details' });
    }
  });
  
  app.get('/:jobId/logs', async (request, reply) => {
    try {
      const { jobId } = request.params;
      
      const result = await getPool().query('SELECT logs FROM jobs WHERE id = $1', [jobId]);
      
      if (result.rows.length === 0) {
        return reply.code(404).send({ error: 'Job not found' });
      }
      
      return {
        logs: result.rows[0].logs || []
      };
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Failed to fetch job logs' });
    }
  });
}