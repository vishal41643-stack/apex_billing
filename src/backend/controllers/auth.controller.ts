import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { username, password, terminalUuid } = req.body;
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.headers['user-agent'];

      const result = await AuthService.login({
        username,
        password,
        terminalUuid,
        ipAddress,
        userAgent,
      });

      return res.status(200).json({
        success: true,
        message: 'Login successful',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body;
      const result = await AuthService.refresh(refreshToken);

      return res.status(200).json({
        success: true,
        message: 'Token refreshed',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const { refreshToken } = req.body;
      if (refreshToken) {
        await AuthService.logout(refreshToken);
      }

      return res.status(200).json({
        success: true,
        message: 'Logged out successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  static async me(req: Request, res: Response) {
    return res.status(200).json({
      success: true,
      data: {
        user: req.user,
      },
    });
  }

  static async verifySupervisorOverride(req: Request, res: Response, next: NextFunction) {
    try {
      const { managerUsername, managerPasswordOrPin, actionType, reason } = req.body;
      const requestedByUserId = req.user!.userId;

      const result = await AuthService.verifySupervisorOverride({
        managerUsername,
        managerPasswordOrPin,
        actionType,
        requestedByUserId,
        reason,
      });

      return res.status(200).json({
        success: true,
        message: 'Supervisor override approved',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
}
