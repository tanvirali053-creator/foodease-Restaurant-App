import type { NextFunction, Request, Response } from 'express';
import { adminAuth, BOOTSTRAPPED_MANAGER_EMAIL } from '../config/firebaseAdmin.ts';

export interface VerifiedRequestUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isManager: boolean;
}

export interface AuthenticatedRequest extends Request {
  authUser?: VerifiedRequestUser;
}

export async function verifyFirebaseToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authorization Bearer token is required.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Authorization token is empty.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = decoded.email ?? '';
    const emailVerified = Boolean(decoded.email_verified);
    req.authUser = {
      uid: decoded.uid,
      email,
      emailVerified,
      isManager: emailVerified && email.toLowerCase() === BOOTSTRAPPED_MANAGER_EMAIL.toLowerCase(),
    };
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? `Invalid or expired token: ${err.message}` : 'Unauthorized',
    });
  }
}

export function requireManager(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.authUser.isManager) {
    res.status(403).json({ error: 'Manager privileges required for this operation.' });
    return;
  }
  next();
}
