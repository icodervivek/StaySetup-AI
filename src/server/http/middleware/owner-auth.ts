import type { NextFunction, Request, Response } from 'express';
import type { AdminAuthService } from '../../application/admin-auth-service';
import type { ProjectService } from '../../application/project-service';

export function requireOwner(projects: ProjectService, admin: AdminAuthService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (admin.isAuthenticated(req)) return next();
    try {
      const token = req.header('x-owner-token') || '';
      if (token && await projects.authorizeOwner(String(req.params.id), token)) return next();
      return res.status(403).json({ error: 'Workspace access is required' });
    } catch (error) { next(error); }
  };
}
