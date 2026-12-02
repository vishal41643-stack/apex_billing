import * as argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { AppError } from '../middlewares/errorHandler.js';
import { UserSessionPayload, RoleType } from '../../shared/types.js';

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
};

export class AuthService {
  /**
   * Hashes a password using Argon2id.
   */
  static async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  /**
   * Verifies a password against an Argon2id hash.
   */
  static async verifyPassword(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  /**
   * Authenticates a user, tracks failed attempts, checks lockouts, and generates tokens.
   */
  static async login(params: {
    username: string;
    password: string;
    terminalUuid?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const { username, password, terminalUuid, ipAddress, userAgent } = params;

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username }, { email: username }],
      },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
            branch: true,
          },
        },
      },
    });

    if (!user) {
      throw new AppError('Invalid username or password', 401);
    }

    if (!user.isActive) {
      throw new AppError('This user account has been deactivated. Please contact your manager.', 403);
    }

    // Check account lockout
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const waitMinutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / (1000 * 60));
      throw new AppError(`Account is temporarily locked due to failed attempts. Please retry in ${waitMinutes} minute(s).`, 429);
    }

    // Verify password
    const isPasswordValid = await this.verifyPassword(user.passwordHash, password);

    if (!isPasswordValid) {
      const failedLogins = user.failedLogins + 1;
      let lockedUntil: Date | null = null;

      if (failedLogins >= 5) {
        lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15-minute lockout
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins,
          lockedUntil,
        },
      });

      throw new AppError('Invalid username or password', 401);
    }

    // Reset failed logins on successful login
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLogins: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    // Determine primary branch and role
    const primaryUserRole = user.userRoles[0];
    if (!primaryUserRole) {
      throw new AppError('User is not assigned to any active branch', 403);
    }

    const roleName = primaryUserRole.role.name as RoleType;
    const permissions = primaryUserRole.role.rolePermissions.map((rp) => rp.permission.key);

    // Terminal verification (if terminal UUID is provided)
    let terminal: { id: string; terminalCode: string } | null = null;
    if (terminalUuid) {
      terminal = await prisma.terminal.findUnique({
        where: { hardwareUuid: terminalUuid },
        select: { id: true, terminalCode: true },
      });
      if (!terminal) {
        throw new AppError(`Terminal (${terminalUuid}) is not registered. Please register this computer.`, 403);
      }
    }

    const payload: UserSessionPayload = {
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: roleName,
      branchId: primaryUserRole.branch.id,
      branchName: primaryUserRole.branch.branchName,
      terminalId: terminal?.id,
      terminalCode: terminal?.terminalCode,
      permissions,
    };

    // Generate Short-Lived Access Token (15 mins)
    const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });

    // Generate Refresh Token (7 days)
    const rawRefreshToken = crypto.randomBytes(32).toString('hex');
    const refreshTokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    // Store hashed refresh token in database
    await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash,
        ipAddress,
        userAgent,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: roleName,
        branchId: primaryUserRole.branch.id,
        branchName: primaryUserRole.branch.branchName,
        terminal: terminal ? { id: terminal.id, code: terminal.terminalCode } : null,
        permissions,
      },
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
      },
    };
  }

  /**
   * Refreshes an access token using a valid refresh token.
   */
  static async refresh(rawRefreshToken: string) {
    const refreshTokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const session = await prisma.session.findUnique({
      where: { refreshTokenHash },
      include: {
        user: {
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: { permission: true },
                    },
                  },
                },
                branch: true,
              },
            },
          },
        },
      },
    });

    if (!session || session.expiresAt < new Date()) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } });
      }
      throw new AppError('Session expired or invalid. Please log in again.', 401);
    }

    const primaryUserRole = session.user.userRoles[0];
    if (!primaryUserRole) {
      throw new AppError('User has no assigned branch', 403);
    }

    const roleName = primaryUserRole.role.name as RoleType;
    const permissions = primaryUserRole.role.rolePermissions.map((rp) => rp.permission.key);

    const payload: UserSessionPayload = {
      userId: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      role: roleName,
      branchId: primaryUserRole.branch.id,
      branchName: primaryUserRole.branch.branchName,
      permissions,
    };

    const newAccessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });

    return { accessToken: newAccessToken };
  }

  /**
   * Logs out a session by revoking the refresh token.
   */
  static async logout(rawRefreshToken: string) {
    const refreshTokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    await prisma.session.deleteMany({
      where: { refreshTokenHash },
    });
    return { success: true };
  }

  /**
   * Verifies a Supervisor PIN/credentials for override authorizations.
   */
  static async verifySupervisorOverride(params: {
    managerUsername: string;
    managerPasswordOrPin: string;
    actionType: string;
    requestedByUserId: string;
    reason: string;
  }) {
    const { managerUsername, managerPasswordOrPin, actionType, requestedByUserId, reason } = params;

    const manager = await prisma.user.findFirst({
      where: {
        OR: [{ username: managerUsername }, { email: managerUsername }],
        isActive: true,
      },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });

    if (!manager) {
      throw new AppError('Manager account not found', 404);
    }

    const hasSupervisorRole = manager.userRoles.some((ur) => ['ADMIN', 'MANAGER'].includes(ur.role.name));
    if (!hasSupervisorRole) {
      throw new AppError('User is not authorized as an administrator or manager', 403);
    }

    const isPasswordValid = await this.verifyPassword(manager.passwordHash, managerPasswordOrPin);
    if (!isPasswordValid) {
      throw new AppError('Invalid supervisor credentials', 401);
    }

    // Generate cryptographic one-time override token
    const overrideToken = crypto.randomUUID();

    const override = await prisma.supervisorOverride.create({
      data: {
        actionType,
        requestedByUserId,
        approvedByUserId: manager.id,
        reason,
        overrideToken,
        isUsed: false,
      },
    });

    return {
      approved: true,
      overrideToken: override.overrideToken,
      managerName: manager.fullName,
    };
  }
}
