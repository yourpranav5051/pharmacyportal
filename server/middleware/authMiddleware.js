import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getJwtSecret } from '../src/config/env.js';

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication required',
    });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Authentication required',
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    if (
      !decoded ||
      typeof decoded !== 'object' ||
      !mongoose.Types.ObjectId.isValid(decoded.userId) ||
      !mongoose.Types.ObjectId.isValid(decoded.pharmacyId)
    ) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid authentication token',
      });
    }

    req.user = {
      userId: String(decoded.userId),
      pharmacyId: String(decoded.pharmacyId),
    };
    return next();
  } catch {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid or expired authentication token',
    });
  }
}
