import type { NextFunction, Request, Response } from 'express';
import type { AdminAuthService } from '../../application/admin-auth-service';

export function requireAdmin(auth: AdminAuthService) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!auth.isAuthenticated(req)) return res.status(401).json({ error: 'Admin authentication required' });
    next();
  };
}
