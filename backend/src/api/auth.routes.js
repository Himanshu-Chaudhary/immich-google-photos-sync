import { googlePhotosService } from '../services/google-photos.service.js';
import { getPool } from '../db/index.js';

export async function authRoutes(app) {
  app.get('/google', async (request, reply) => {
    const authUrl = googlePhotosService.getAuthUrl();
    return { authUrl };
  });
  
  app.get('/google/callback', async (request, reply) => {
    try {
      const { code } = request.query;
      
      if (!code) {
        return reply.code(400).send({ error: 'Authorization code missing' });
      }
      
      const tokens = await googlePhotosService.getTokenFromCode(code);
      
      await getPool().query(
        `INSERT INTO settings (key, value) 
         VALUES ('google_tokens', $1) 
         ON CONFLICT (key) 
         DO UPDATE SET value = $1, updated_at = CURRENT_TIMESTAMP`,
        [JSON.stringify(tokens)]
      );
      
      reply.type('text/html').send(`
        <html>
          <body>
            <script>
              window.opener.postMessage({ type: 'AUTH_SUCCESS' }, '*');
              window.close();
            </script>
            <p>Authentication successful! You can close this window.</p>
          </body>
        </html>
      `);
    } catch (error) {
      request.log.error(error);
      reply.type('text/html').send(`
        <html>
          <body>
            <script>
              window.opener.postMessage({ type: 'AUTH_ERROR', error: '${error.message}' }, '*');
            </script>
            <p>Authentication failed: ${error.message}</p>
          </body>
        </html>
      `);
    }
  });
  
  app.get('/status', async (request, reply) => {
    try {
      const result = await getPool().query(
        `SELECT value FROM settings WHERE key = 'google_tokens'`
      );
      
      const hasTokens = result.rows.length > 0;
      let isValid = false;
      
      if (hasTokens) {
        try {
          const tokens = JSON.parse(result.rows[0].value);
          googlePhotosService.setCredentials(tokens);
          await googlePhotosService.listAlbums();
          isValid = true;
        } catch (error) {
          isValid = false;
        }
      }
      
      return {
        authenticated: hasTokens && isValid,
        needsAuth: !hasTokens || !isValid
      };
    } catch (error) {
      request.log.error(error);
      return { authenticated: false, needsAuth: true };
    }
  });
}