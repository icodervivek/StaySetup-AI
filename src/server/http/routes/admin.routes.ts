import { Router } from 'express';
import type { AdminAuthService } from '../../application/admin-auth-service';
import type { ProjectService } from '../../application/project-service';
import { requireAdmin } from '../middleware/admin-auth';
import { adminLoginSchema, validationError } from '../schemas/request-schemas';
import { rateLimit } from '../middleware/rate-limit';

export function createAdminRouter(auth: AdminAuthService, projects: ProjectService) {
  const router = Router();
  router.post('/login', rateLimit({ windowMs: 60_000, max: 10 }), (req, res) => {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(422).json(validationError(parsed));
    const session = auth.login(parsed.data.email, parsed.data.password);
    if (!session) return res.status(401).json({ error: 'Invalid admin credentials' });
    auth.setCookie(res, session.token);
    return res.json({ authenticated: true, email: session.email });
  });
  router.post('/logout', (req, res) => { auth.logout(req); auth.setCookie(res, '', 0); res.json({ authenticated: false }); });
  router.get('/me', requireAdmin(auth), (req, res) => res.json({ authenticated: true, email: auth.email(req) }));
  router.get('/projects', requireAdmin(auth), async (_req, res, next) => { try { res.json({ projects: await projects.list() }); } catch (error) { next(error); } });
  router.get('/projects/:id', requireAdmin(auth), async (req, res, next) => { try { res.json(await projects.detail(String(req.params.id))); } catch (error) { next(error); } });
  return router;
}
