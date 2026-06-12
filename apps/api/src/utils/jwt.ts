import jwt, { SignOptions } from 'jsonwebtoken';

const JWT_SECRET: string = process.env['JWT_SECRET'] || 'default-secret-change-me';
const JWT_EXPIRY = (process.env['JWT_EXPIRY'] || '7d') as SignOptions['expiresIn'];

export interface TokenPayload {
  userId: string;
  username: string;
}

export const generateToken = (userId: string, username: string): string => {
  const payload: TokenPayload = { userId, username };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
};

export const verifyToken = (token: string): TokenPayload | null => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload & { exp: number; iat: number };
    return {
      userId: decoded.userId,
      username: decoded.username,
    };
  } catch {
    return null;
  }
};