import { betterAuth } from 'better-auth';
import { Pool } from 'pg';

const globalForAuth = globalThis as unknown as { authPool?: Pool };
const pool = globalForAuth.authPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
});
if (process.env.NODE_ENV !== 'production') globalForAuth.authPool = pool;

export const auth = betterAuth({
  database: pool,
  emailAndPassword: { enabled: true },
  trustedOrigins: [
    'http://localhost:3000',
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ],
});
