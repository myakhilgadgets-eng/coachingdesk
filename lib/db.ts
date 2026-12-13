import { Pool } from 'pg';

const globalForPg = globalThis as unknown as { coachingDeskPool?: Pool };

export const db = globalForPg.coachingDeskPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
});

if (process.env.NODE_ENV !== 'production') globalForPg.coachingDeskPool = db;
