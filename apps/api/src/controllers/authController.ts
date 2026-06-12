import { Request, Response, NextFunction } from 'express';
import * as authService from '../services/authService.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { createAppError } from '../middleware/errorHandler.js';

/**
 * Register a new user
 */
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      throw createAppError('用户名和密码不能为空', 400, 'MISSING_FIELDS');
    }

    if (username.length > 50) {
      throw createAppError('用户名长度不能超过50个字符', 400, 'INVALID_USERNAME');
    }

    if (password.length < 6) {
      throw createAppError('密码长度不能少于6个字符', 400, 'INVALID_PASSWORD');
    }

    const result = await authService.register(username, password);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Login with existing user
 */
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      throw createAppError('用户名和密码不能为空', 400, 'MISSING_FIELDS');
    }

    const result = await authService.login(username, password);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get current user info (requires authentication)
 */
export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      throw createAppError('请先登录', 401, 'AUTH_REQUIRED');
    }

    const result = await authService.getUserById(req.user.userId);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};