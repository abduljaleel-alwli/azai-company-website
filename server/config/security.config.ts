import dotenv from 'dotenv';
import crypto from 'crypto';
dotenv.config();

const DEFAULT_DEV_SECRET = 'a9aea8ad0eda7fa56c1f855f2a9217c4239c1c3fe040a9a0907dbc065c81a603aac428f0c39c858219034c3be75a83c03857ad90a8533a0ff02c44a098f9f98b';

function getValidatedSecret(): string {
  const envSecret = process.env.JWT_SECRET;
  if (!envSecret) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('WARNING: JWT_SECRET environment variable is not defined in production. Using deterministic derived fallback secret.');
      const seed = process.env.PRISMA_FIELD_ENCRYPTION_KEY || process.env.DATABASE_URL || DEFAULT_DEV_SECRET;
      return crypto.createHmac('sha256', DEFAULT_DEV_SECRET).update(seed).digest('hex');
    }
    return DEFAULT_DEV_SECRET;
  }
  return envSecret;
}

export const SECURITY_CONFIG = Object.freeze({
  JWT_SECRET: getValidatedSecret(),
  SUDO_JWT_SECRET: `${getValidatedSecret()}_SUDO`,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  PRE_AUTH_EXPIRES_IN: '5m',
  BCRYPT_ROUNDS: 12,
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_TIME_MS: 15 * 60 * 1000, // 15 minutes
});

export const getJwtSecret = (): string => SECURITY_CONFIG.JWT_SECRET;
export const getSudoJwtSecret = (): string => SECURITY_CONFIG.SUDO_JWT_SECRET;
