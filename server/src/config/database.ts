import mysql from 'mysql2/promise';

/**
 * MySQL connection pool.
 * All model functions use this pool — never open individual connections.
 * Configuration is read entirely from environment variables.
 */
const pool = mysql.createPool({
  host:               process.env.DB_HOST     ?? 'localhost',
  port:               Number(process.env.DB_PORT ?? 3306),
  user:               process.env.DB_USER     ?? 'root',
  password:           process.env.DB_PASSWORD ?? '',
  database:           process.env.DB_NAME     ?? 'ai_job_portal',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone:           'Z',            // store/retrieve timestamps as UTC
});

/**
 * Verify the pool can reach MySQL.
 * Called once at server startup — exits the process on failure so
 * the error is visible immediately rather than at the first request.
 */
export async function checkDatabaseConnection(): Promise<void> {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.query('SELECT 1');
    console.log('✓ Database connected successfully');
  } catch (err) {
    console.error('✗ Database connection failed:', (err as Error).message);
    process.exit(1);
  } finally {
    connection?.release();
  }
}

export default pool;
