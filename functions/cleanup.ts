// Neon Function, run on a schedule: removes positions older than 7 days and ended sessions.
// The app prunes positions only while new ones arrive; this also covers quiet days.
// The URL is public, so only Neon's own trigger deliveries are accepted.
import { attachDatabasePool } from '@neon/functions';
import { parseTriggerDelivery } from '@neon/functions/triggers';
import { Pool } from 'pg';
import { KEEP_DAYS } from '../src/lib/position-rules';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
attachDatabasePool(pool);

export default {
  async fetch(request: Request): Promise<Response> {
    const delivery = await parseTriggerDelivery(request);
    if (!delivery.ok) return new Response('unauthorized', { status: 401 });

    const now = new Date();
    const oldest = new Date(now.getTime() - KEEP_DAYS * 86400_000).toISOString();
    const positions = await pool.query('DELETE FROM positions WHERE at < $1', [oldest]);
    const sessions = await pool.query('DELETE FROM sessions WHERE ends_at <= $1', [now.toISOString()]);
    const result = { positions: positions.rowCount, sessions: sessions.rowCount };
    console.log('cleanup', JSON.stringify(result));
    return Response.json(result);
  },
};
