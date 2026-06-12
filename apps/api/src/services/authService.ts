import crypto from 'crypto';
import { query } from '../db/postgres.js';
import { generateToken } from '../utils/jwt.js';
import { createAppError } from '../middleware/errorHandler.js';
import {
  isMemoryMode,
  memoryCreateUser,
  memoryFindUserByUsername,
  memoryFindUserById,
} from '../db/memory.js';

// scrypt password hashing constants
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_LENGTH = 16;
const SCRYPT_COST = 16384; // N
const SCRYPT_BLOCK_SIZE = 8; // r
const SCRYPT_PARALLELIZATION = 1; // p

/**
 * Hash a password using crypto.scrypt
 */
const hashPassword = async (password: string): Promise<string> => {
  const salt = crypto.randomBytes(SCRYPT_SALT_LENGTH);
  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELIZATION },
      (err, key) => {
        if (err) reject(err);
        else resolve(key);
      }
    );
  });
  // Store as salt:hash format
  return salt.toString('hex') + ':' + derivedKey.toString('hex');
};

/**
 * Verify a password against a stored hash
 */
const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const saltHex = parts[0];
  const keyHex = parts[1];
  if (!saltHex || !keyHex) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const storedKey = Buffer.from(keyHex, 'hex');

  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEY_LENGTH,
      { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELIZATION },
      (err, key) => {
        if (err) reject(err);
        else resolve(key);
      }
    );
  });

  return crypto.timingSafeEqual(derivedKey, storedKey);
};

/**
 * Register a new user
 */
export const register = async (
  username: string,
  password: string
): Promise<{ token: string; user: { id: string; username: string } }> => {
  if (isMemoryMode()) {
    // Check if username already exists
    const existing = memoryFindUserByUsername(username);
    if (existing) {
      throw createAppError('用户名已被占用', 409, 'USERNAME_TAKEN');
    }

    const passwordHash = await hashPassword(password);
    const user = memoryCreateUser(username, passwordHash);
    const token = generateToken(user.id, user.username);

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
      },
    };
  }

  // Check if username already exists
  const existing = await query('SELECT id FROM users WHERE username = $1', [username]);
  if (existing.rows.length > 0) {
    throw createAppError('用户名已被占用', 409, 'USERNAME_TAKEN');
  }

  const passwordHash = await hashPassword(password);
  const result = await query(
    'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username',
    [username, passwordHash]
  );

  const user = result.rows[0]!;
  const token = generateToken(user.id, user.username);

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
    },
  };
};

/**
 * Login with existing user
 */
export const login = async (
  username: string,
  password: string
): Promise<{ token: string; user: { id: string; username: string } }> => {
  if (isMemoryMode()) {
    const user = memoryFindUserByUsername(username);
    if (!user) {
      throw createAppError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
    }

    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      throw createAppError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
    }

    const token = generateToken(user.id, user.username);

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
      },
    };
  }

  const result = await query(
    'SELECT id, username, password_hash FROM users WHERE username = $1',
    [username]
  );

  if (result.rows.length === 0) {
    throw createAppError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
  }

  const user = result.rows[0]!;
  const isValid = await verifyPassword(password, user.password_hash);

  if (!isValid) {
    throw createAppError('用户名或密码错误', 401, 'INVALID_CREDENTIALS');
  }

  const token = generateToken(user.id, user.username);

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
    },
  };
};

/**
 * Get current user info by ID
 */
export const getUserById = async (
  userId: string
): Promise<{ id: string; username: string; email: string | null; avatar: string | null }> => {
  if (isMemoryMode()) {
    const user = memoryFindUserById(userId);
    if (!user) {
      throw createAppError('用户不存在', 404, 'USER_NOT_FOUND');
    }
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
    };
  }

  const result = await query(
    'SELECT id, username, email, avatar FROM users WHERE id = $1',
    [userId]
  );

  if (result.rows.length === 0) {
    throw createAppError('用户不存在', 404, 'USER_NOT_FOUND');
  }

  const user = result.rows[0]!;
  return {
    id: user.id,
    username: user.username,
    email: user.email || null,
    avatar: user.avatar || null,
  };
};