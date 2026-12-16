import { Router } from 'express';
import type { GithubDesktopService } from '../services/githubDesktopService.js';

export function createDesktopRouter(desktopService: GithubDesktopService): Router {
  const router = Router();

  router.get('/overview', async (req, res, next) => {
    try {
      const refreshRaw = String(req.query.refresh ?? '').trim().toLowerCase();
      const forceRefresh = refreshRaw === '1' || refreshRaw === 'true';
      const overview = await desktopService.getOverview({ forceRefresh });
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(overview);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
