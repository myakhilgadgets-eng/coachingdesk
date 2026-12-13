import { Pool } from 'pg';

const globalForPg = globalThis as unknown as { coachingDeskPool?: Pool };
function databaseConnectionString() {
  const value = process.env.DATABASE_URL;
  if (!value || process.env.NODE_ENV !== 'production') return value;
  try {
    const url = new URL(value);
    // Use explicit certificate and hostname verification; avoid legacy pg sslmode warnings.
    url.searchParams.set('sslmode', 'verify-full');
    return url.toString();
  } catch {
    return value;
  }
}


export const db = globalForPg.coachingDeskPool ?? new Pool({
  connectionString: databaseConnectionString(),
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
});

if (process.env.NODE_ENV !== 'production') globalForPg.coachingDeskPool = db;
