import { Router } from 'express';
import { z } from 'zod';
import { AuthController } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser } from '../middlewares/auth.js';

const router = Router();

const loginSchema = z.object({
  username: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
  terminalUuid: z.string().optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

const supervisorOverrideSchema = z.object({
  managerUsername: z.string().min(1, 'Manager username is required'),
  managerPasswordOrPin: z.string().min(1, 'Password or PIN is required'),
  actionType: z.string().min(1, 'Action type is required'),
  reason: z.string().min(1, 'Reason for override is required'),
});

router.post('/login', validate({ body: loginSchema }), AuthController.login);
router.post('/refresh', validate({ body: refreshSchema }), AuthController.refresh);
router.post('/logout', AuthController.logout);
router.get('/me', authenticateUser, AuthController.me);
router.post(
  '/supervisor-override',
  authenticateUser,
  validate({ body: supervisorOverrideSchema }),
  AuthController.verifySupervisorOverride
);

export const authRoutes = router;
