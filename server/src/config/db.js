import mongoose from 'mongoose';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/real_estate_crm';

/**
 * Connect to MongoDB. The server keeps running even when the database is
 * unavailable so local development can proceed without a live DB.
 */
export async function connectDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`[db] MongoDB connected: ${mongoose.connection.host}`);
  } catch (err) {
    console.error(`[db] MongoDB connection failed: ${err.message}`);
    console.warn('[db] Server will continue without a database. Set MONGO_URI to connect.');
  }
}
