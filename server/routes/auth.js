import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { Pharmacy } from '../models/Pharmacy.js';
import { User } from '../models/User.js';
import { env, getJwtSecret } from '../src/config/env.js';

const router = express.Router();

function issueToken(user) {
  return jwt.sign(
    {
      userId: String(user._id),
      pharmacyId: String(user.pharmacyId),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: `${env.jwtExpiryMinutes}m` }
  );
}

function formatAuthPayload(token, user, pharmacy) {
  return {
    token,
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      pharmacyId: String(user.pharmacyId),
    },
    pharmacy: {
      id: String(pharmacy._id),
      name: pharmacy.name,
      nearExpiryDays: pharmacy.nearExpiryDays,
    },
  };
}

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    const fieldErrors = {};

    if (typeof email !== 'string' || !email.trim()) {
      fieldErrors.email = 'Email is required';
    }
    if (typeof password !== 'string' || password.length === 0) {
      fieldErrors.password = 'Password is required';
    }
    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({
        status: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        fieldErrors,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password',
        fieldErrors: {},
      });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password',
        fieldErrors: {},
      });
    }

    const pharmacy = await Pharmacy.findOne({ _id: user.pharmacyId });
    if (!pharmacy) {
      return res.status(401).json({
        status: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password',
        fieldErrors: {},
      });
    }

    const token = issueToken(user);
    return res.status(200).json(formatAuthPayload(token, user, pharmacy));
  } catch (err) {
    return next(err);
  }
});

router.post('/register', async (req, res, next) => {
  const { pharmacyName, name, email, password, nearExpiryDays } = req.body ?? {};
  const fieldErrors = {};

  if (typeof pharmacyName !== 'string' || !pharmacyName.trim()) {
    fieldErrors.pharmacyName = 'Pharmacy name is required';
  } else if (pharmacyName.trim().length > 150) {
    fieldErrors.pharmacyName = 'Pharmacy name must be at most 150 characters';
  }

  if (typeof name !== 'string' || !name.trim()) {
    fieldErrors.name = 'Name is required';
  } else if (name.trim().length > 100) {
    fieldErrors.name = 'Name must be at most 100 characters';
  }

  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    fieldErrors.email = 'Valid email is required';
  } else if (normalizedEmail.length > 150) {
    fieldErrors.email = 'Email must be at most 150 characters';
  }

  if (typeof password !== 'string' || password.length < 6) {
    fieldErrors.password = 'Password must be at least 6 characters';
  } else if (password.length > 128) {
    fieldErrors.password = 'Password must be at most 128 characters';
  }

  const parsedWarnDays = nearExpiryDays === undefined ? 60 : nearExpiryDays;
  if (
    typeof parsedWarnDays !== 'number' ||
    !Number.isInteger(parsedWarnDays) ||
    parsedWarnDays < 1 ||
    parsedWarnDays > 365
  ) {
    fieldErrors.nearExpiryDays = 'nearExpiryDays must be an integer between 1 and 365';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return res.status(400).json({
      status: 400,
      error: 'Bad Request',
      message: 'Validation failed',
      fieldErrors,
    });
  }

  let session;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    await Promise.all([Pharmacy.init(), User.init()]);

    session = await mongoose.startSession();
    let createdPharmacy;
    let createdUser;

    await session.withTransaction(async () => {
      const [pharmacyDoc] = await Pharmacy.create(
        [{ name: pharmacyName.trim(), nearExpiryDays: parsedWarnDays }],
        { session }
      );
      const [userDoc] = await User.create(
        [
          {
            pharmacyId: pharmacyDoc._id,
            name: name.trim(),
            email: normalizedEmail,
            passwordHash,
            role: 'pharmacist',
          },
        ],
        { session }
      );
      createdPharmacy = pharmacyDoc;
      createdUser = userDoc;
    });

    const token = issueToken(createdUser);
    return res.status(201).json(formatAuthPayload(token, createdUser, createdPharmacy));
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: 409,
        error: 'Conflict',
        message: 'An account with this email already exists',
        fieldErrors: {},
      });
    }
    return next(err);
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

export default router;
