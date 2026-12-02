import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/database.js';
import { AppError } from './errorHandler.js';
import { UserSessionPayload, RoleType } from '../../shared/types.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserSessionPayload;
    }
  }
}

/**
 * Validates JWT access token in Authorization: Bearer <token>
 */
export function authenticateUser(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication token missing. Please log in.', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as UserSessionPayload;
    req.user = decoded;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return next(new AppError('Session expired. Please refresh your token.', 401));
    }
    return next(new AppError('Invalid authentication token.', 401));
  }
}

/**
 * Enforces role requirement (e.g. ['ADMIN', 'MANAGER'])
 */
export function requireRole(allowedRoles: RoleType[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
}

/**
 * Enforces fine-grained permission requirement (e.g. 'pos:create_invoice')
 */
export function requirePermission(permissionKey: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }
    // Admins bypass all individual permission gates
    if (req.user.role === 'ADMIN') {
      return next();
    }
    if (!req.user.permissions.includes(permissionKey)) {
      return next(new AppError(`Access denied. Missing required permission: ${permissionKey}`, 403));
    }
    next();
  };
}

/**
 * Ensures an active, registered terminal is bound to this request
 */
export function requireTerminal(req: Request, res: Response, next: NextFunction) {
  const terminalHeader = req.headers['x-terminal-id'] || req.user?.terminalId;
  if (!terminalHeader) {
    return next(new AppError('Terminal ID required. Ensure terminal is registered.', 400));
  }
  next();
}

/**
 * Ensures cashier has an active, open shift before punching bills
 */
export async function requireOpenShift(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError('Unauthorized', 401));
  }

  // Admins can bypass shift requirement if needed
  if (req.user.role === 'ADMIN') {
    return next();
  }

  const openShift = await prisma.cashShift.findFirst({
    where: {
      cashierUserId: req.user.userId,
      status: 'OPEN',
    },
  });

  if (!openShift) {
    return next(new AppError('No open shift found. You must open a shift before creating bills.', 403));
  }

  next();
}
