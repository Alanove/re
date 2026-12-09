import type { PublicUser } from '../domain/models.js';
import 'express-session';

declare global {
  namespace Express {
    interface Request {
      currentUser?: PublicUser;
    }
  }
}

declare module 'express-session' {
  interface SessionData {
    userId?: number;
    csrfToken?: string;
    flash?: { type: 'success' | 'danger' | 'warning' | 'info'; message: string };
    returnTo?: string;
  }
}
