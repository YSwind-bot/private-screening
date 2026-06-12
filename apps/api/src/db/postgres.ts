import { Pool, PoolConfig, QueryResult, PoolClient } from 'pg';

const USE_MEMORY_DB = process.env['USE_MEMORY_DB'] === 'true';

let pool: Pool | null = null;

if (!USE_MEMORY_DB) {
  const poolConfig: PoolConfig = {
    connectionString: process.env['DATABASE_URL'],
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  };

  pool = new Pool(poolConfig);

  pool.on('error', (err: Error) => {
    console.error('[private-screening] Unexpected PostgreSQL pool error:', err);
  });
} else {
  console.log('[private-screening] Using memory database (USE_MEMORY_DB=true)');
}

export const query = async (text: string, params?: unknown[]): Promise<QueryResult> => {
  if (!pool) {
    throw new Error('[private-screening] PostgreSQL not available in memory mode');
  }
  const start = Date.now();
  const result = await pool.query(text, params);
  const duration = Date.now() - start;
  console.log('[private-screening] SQL query executed', { text, duration, rows: result.rowCount });
  return result;
};

export const getClient = async (): Promise<PoolClient> => {
  if (!pool) {
    throw new Error('[private-screening] PostgreSQL not available in memory mode');
  }
  const client = await pool.connect();
  return client;
};

export default pool;