import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import User from '../src/models/User.js';
import { signToken } from '../src/utils/jwt.js';

let replSet = null;

export async function connectTestDB() {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replSet.getUri();
  await mongoose.connect(uri);
  // Ensure indexes exist (e.g. unique email on User).
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function disconnectTestDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function createUserWithToken({
  name = 'Test User',
  email = `user-${Math.random().toString(36).slice(2)}@crm.test`,
  password = 'Password123!',
  role = 'agent'
} = {}) {
  const user = await User.create({ name, email, password, role });
  const token = signToken({ sub: user._id.toString(), role: user.role });
  return { user, token, authHeader: `Bearer ${token}` };
}
