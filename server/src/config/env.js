import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEnvPath = path.resolve(__dirname, '../../.env');
const rootEnvPath = path.resolve(__dirname, '../../../.env');

dotenv.config({ path: serverEnvPath });
dotenv.config({ path: rootEnvPath });

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiryMinutes: Number(process.env.JWT_EXPIRY_MINUTES) || 480,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  appTimezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
};

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET || env.jwtSecret;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be configured and at least 32 bytes long');
  }
  return secret;
}
