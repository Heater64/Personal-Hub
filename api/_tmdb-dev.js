import { handleTmdbRequest } from './_tmdb-core.js';

/**
 * Middleware de desarrollo para que `/api/tmdb` funcione también con el
 * servidor local de Vite (en producción lo sirve `api/tmdb.js`).
 */
export function localTmdbApi() {
  return {
    name: 'tamp-local-tmdb-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = new URL(req.url || '/', 'http://localhost').pathname;
        if (pathname !== '/api/tmdb') return next();
        // Si la migración del limitador todavía no está aplicada en Supabase,
        // el servidor local usa un contador en memoria con el mismo límite.
        // Producción continúa exigiendo el RPC compartido entre instancias.
        const result = await handleTmdbRequest(req, { localRateLimit: true });
        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'private, max-age=120');
        res.end(JSON.stringify(result.body));
      });
    },
  };
}
