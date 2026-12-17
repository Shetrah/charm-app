const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PostgresDatabase } = require('../src/postgres');

test('PostgreSQL adapter converts SQLite-style placeholders and promotion timestamps', async () => {
  let captured;
  const db = new PostgresDatabase({
    query: async (sql, params) => {
      captured = { sql, params };
      return { rows: [], rowCount: 0 };
    },
  });
  await db.prepare(`SELECT id FROM promotions WHERE product_id = ? AND
    (starts_at IS NULL OR datetime(starts_at)<=datetime('now'))`).all(12);
  assert.deepEqual(captured, {
    sql: 'SELECT id FROM promotions WHERE product_id = $1 AND\n    (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP)',
    params: [12],
  });
});

test('PostgreSQL nested transactions use savepoints on the checked-out connection', async () => {
  const statements = [];
  const client = {
    query: async (sql, params) => {
      statements.push({ sql, params });
      return { rows: [], rowCount: 1 };
    },
    release: () => {},
  };
  const db = new PostgresDatabase({ connect: async () => client });
  await db.transaction(async () => {
    await db.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(7);
    await db.transaction(async () => {
      await db.prepare('UPDATE users SET rewards_claimed=rewards_claimed+1 WHERE id=?').run(7);
    })();
  })();
  assert.deepEqual(statements.map(entry => entry.sql), [
    'BEGIN',
    'SELECT id FROM users WHERE id=$1 FOR UPDATE',
    'SAVEPOINT sp_1',
    'UPDATE users SET rewards_claimed=rewards_claimed+1 WHERE id=$1',
    'RELEASE SAVEPOINT sp_1',
    'COMMIT',
  ]);
});
