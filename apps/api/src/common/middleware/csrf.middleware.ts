import type { NextFunction, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';

/**
 * Double-submit CSRF for cookie-authenticated browser clients.
 * Safe for Bearer-only mobile clients (header optional when Authorization Bearer present).
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  const path = req.path || '';

  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    if (!req.cookies?.csrf_token) {
      const token = randomBytes(24).toString('hex');
      res.cookie('csrf_token', token, {
        httpOnly: false,
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE === 'true',
        path: '/',
      });
    }
    return next();
  }

  // Auth bootstrap endpoints + Bearer clients are exempt (SameSite refresh cookie still applies).
  if (path.startsWith('/api/v1/auth') || path.startsWith('/auth')) {
    return next();
  }

  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    return next();
  }

  const cookieToken = req.cookies?.csrf_token;
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({
      code: 'CSRF_REJECTED',
      message: 'Validación CSRF fallida',
    });
  }
  return next();
}
