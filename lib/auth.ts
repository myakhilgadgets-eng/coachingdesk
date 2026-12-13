import { betterAuth } from 'better-auth';
import { Pool } from 'pg';
import { randomUUID } from 'node:crypto';

const globalForAuth = globalThis as unknown as { authPool?: Pool };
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

const pool = globalForAuth.authPool ?? new Pool({
  connectionString: databaseConnectionString(),
  max: 5,
  idleTimeoutMillis: 30000,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : undefined,
});
if (process.env.NODE_ENV !== 'production') globalForAuth.authPool = pool;

export const auth = betterAuth({
  database: pool,
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const name = user.name?.trim() || 'My Institute';
          const slug = name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,36) + '-' + randomUUID().slice(0,8);
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            const institute = await client.query(
              'INSERT INTO institutes(name,slug,owner_user_id) VALUES($1,$2,$3) RETURNING id',
              [name, slug, user.id],
            );
            await client.query(
              'INSERT INTO institute_members(institute_id,user_id,role) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',
              [institute.rows[0].id, user.id, 'owner'],
            );
            await client.query('COMMIT');
          } catch (error) {
            await client.query('ROLLBACK');
            console.error('New user institute provisioning failed', error);
            throw error;
          } finally { client.release(); }
        },
      },
    },
  },
  trustedOrigins: [
    'http://localhost:3000',
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ],
});
