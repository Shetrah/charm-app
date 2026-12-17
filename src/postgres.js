const { AsyncLocalStorage } = require('node:async_hooks');
const { Pool, types } = require('pg');

types.setTypeParser(20, value => Number(value));

function placeholders(sql) {
  let index = 0;
  return sql
    .replace(/datetime\((starts_at|ends_at)\)\s*<=\s*datetime\('now'\)/gi, '$1 <= CURRENT_TIMESTAMP')
    .replace(/datetime\((starts_at|ends_at)\)\s*>\s*datetime\('now'\)/gi, '$1 > CURRENT_TIMESTAMP')
    .replace(/datetime\('now'\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/\?/g, () => `$${++index}`);
}

class PostgresDatabase {
  constructor(pool) {
    this.pool = pool;
    this.transactions = new AsyncLocalStorage();
    this.isPostgres = true;
  }

  static async open(connectionString) {
    if (!connectionString) throw new Error('DATABASE_URL is required for PostgreSQL');
    const pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: true },
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    const db = new PostgresDatabase(pool);
    try {
      await db.query('SELECT 1');
      return db;
    } catch (error) {
      await pool.end();
      throw error;
    }
  }

  async query(sql, params = []) {
    const client = this.transactions.getStore()?.client || this.pool;
    const statement = placeholders(sql);
    return params.length ? client.query(statement, params) : client.query(statement);
  }

  prepare(sql) {
    return {
      get: async (...params) => (await this.query(sql, params)).rows[0],
      all: async (...params) => (await this.query(sql, params)).rows,
      run: async (...params) => {
        const result = await this.query(sql, params);
        return { changes: result.rowCount, lastInsertRowid: result.rows[0]?.id };
      },
    };
  }

  async exec(sql) {
    const client = this.transactions.getStore()?.client || this.pool;
    return client.query(sql);
  }

  transaction(fn) {
    return async (...args) => {
      const current = this.transactions.getStore();
      if (current) {
        const savepoint = `sp_${++current.savepoint}`;
        await current.client.query(`SAVEPOINT ${savepoint}`);
        try {
          const result = await fn(...args);
          await current.client.query(`RELEASE SAVEPOINT ${savepoint}`);
          return result;
        } catch (error) {
          await current.client.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          await current.client.query(`RELEASE SAVEPOINT ${savepoint}`);
          throw error;
        }
      }

      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const result = await this.transactions.run({ client, savepoint: 0 }, () => fn(...args));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    };
  }

  async close() {
    await this.pool.end();
  }
}

module.exports = { PostgresDatabase };
