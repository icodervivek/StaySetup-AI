import { Router } from 'express';
import type { ProjectService } from '../../application/project-service';
import type { AdminAuthService } from '../../application/admin-auth-service';
import { cleanText } from '../../domain/projects/project-domain';
import { validateProject } from '../../domain/onboarding/validation';
import { requireAdmin } from '../middleware/admin-auth';
import { createProjectSchema, messageSchema, reviewSchema, validationError } from '../schemas/request-schemas';
import { rateLimit } from '../middleware/rate-limit';
import { requireOwner } from '../middleware/owner-auth';

export function createProjectRouter(projects: ProjectService, auth: AdminAuthService) {
  const router = Router();
  const ownerOnly = requireOwner(projects, auth);

  router.post('/', rateLimit({ windowMs: 60_000, max: 20 }), async (req, res, next) => {
    try { const parsed = createProjectSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json(validationError(parsed)); res.status(201).json(await projects.create(parsed.data)); } catch (error) { next(error); }
  });
  router.get('/:id', ownerOnly, async (req, res, next) => {
    try { res.json(await projects.get(String(req.params.id))); } catch (error) { next(error); }
  });
  router.post('/:id/messages', ownerOnly, rateLimit({ windowMs: 60_000, max: 60 }), async (req, res, next) => {
    try {
      const parsed = messageSchema.safeParse(req.body);
      if (!parsed.success) return res.status(422).json(validationError(parsed));
      const message = cleanText(parsed.data.message);
      const result = await projects.addMessage(String(req.params.id), message);
      res.json({ ...result.project, nextQuestion: result.result.nextQuestion, ai: { provider: result.result.provider, model: result.result.model } });
    } catch (error) { next(error); }
  });
  router.post('/:id/submit', ownerOnly, async (req, res, next) => {
    try { res.json(await projects.submit(String(req.params.id))); } catch (error) { next(error); }
  });
  router.post('/:id/review', requireAdmin(auth), async (req, res, next) => {
    try { const parsed = reviewSchema.safeParse(req.body); if (!parsed.success) return res.status(422).json(validationError(parsed)); res.json(await projects.review(String(req.params.id), parsed.data.action, cleanText(parsed.data.reason))); } catch (error) { next(error); }
  });
  router.get('/:id/report.json', ownerOnly, async (req, res, next) => {
    try {
      const project = await projects.get(String(req.params.id));
      if (project.status !== 'approved' || !project.approvedVersion) return res.status(409).json({ error: 'Reviewer approval is required before export' });
      res.json({ schemaVersion: '2.0', projectId: project.id, approvedVersion: project.approvedVersion.version, approvedAt: project.approvedVersion.at, configurationHash: project.approvedVersion.hash, property: project.approvedVersion.configuration, validation: validateProject(project) });
    } catch (error) { next(error); }
  });
  return router;
}
