import mongoose from "mongoose";
import { getServerEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__mongooseCache ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__mongooseCache) {
  globalThis.__mongooseCache = cached;
}

/**
 * Connects to MongoDB using a cached singleton connection across Next.js
 * hot reloads and serverless route invocations.
 */
export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const { MONGODB_URI } = getServerEnv();
    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        maxPoolSize: 10,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 5000,
      })
      .then((m) => {
        logger.info("Connected to MongoDB");
        return m;
      })
      .catch((error: unknown) => {
        cached.promise = null;
        logger.error({ err: error }, "MongoDB connection failed");
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
