import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AuthUser, UserRole } from '../../shared/types.ts';
import { getUserBySessionToken } from '../db/repositories/users.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  sessionToken?: string;
}

export function createAuthMiddleware(db: DatabaseSync) {
  const optionalAuth = (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice('Bearer '.length).trim();
      if (token) {
        const user = getUserBySessionToken(db, token);
        if (user) {
          req.authUser = user;
          req.sessionToken = token;
        }
      }
    }
    next();
  };

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }

    const user = getUserBySessionToken(db, token);
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }

    req.authUser = user;
    req.sessionToken = token;
    next();
  };

  const requireRole = (role: UserRole) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      requireAuth(req, res, () => {
        if (!req.authUser || req.authUser.role !== role) {
          res.status(403).json({ error: `This action requires a ${role} account.` });
          return;
        }
        next();
      });
    };
  };

  const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      if (!req.authUser || !req.authUser.isAdmin) {
        res.status(403).json({ error: 'Administrator authorization is required for this action.' });
        return;
      }
      next();
    });
  };

  return { optionalAuth, requireAuth, requireRole, requireAdmin };
}
