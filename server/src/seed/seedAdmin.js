import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User, { ROLES } from '../models/User.js';

dotenv.config();

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/real_estate_crm';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@crm.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';
const ADMIN_NAME = process.env.ADMIN_NAME || 'System Admin';

/**
 * Seed the admin account. Idempotent — safe to run multiple times.
 * Run with: npm run seed -w server
 */
async function seedAdmin() {
  await mongoose.connect(MONGO_URI);
  console.log('[seed] connected to MongoDB');

  const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    console.log(`[seed] admin already exists (${ADMIN_EMAIL}) — updating to admin role`);
    existing.role = ROLES.ADMIN;
    await existing.save();
  } else {
    await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: ROLES.ADMIN
    });
    console.log(`[seed] admin created (${ADMIN_EMAIL})`);
  }

  await mongoose.disconnect();
  console.log('[seed] done');
}

seedAdmin().catch((err) => {
  console.error('[seed] failed:', err.message);
  process.exit(1);
});
