// Node 22 SQLite adapter for local development and tests.
const { AsyncLocalStorage } = require('node:async_hooks');
const { DatabaseSync } = require('node:sqlite');
module.exports = class SQLite {
  constructor(file) {
    this.raw = new DatabaseSync(file);
    this.transactions = new AsyncLocalStorage();
    this.lock = Promise.resolve();
    this.pendingTransactions = 0;
    this.raw.exec('PRAGMA busy_timeout=5000');
  }
  prepare(sql) {
    return {
      get: (...args) => this.execute(sql, 'get', args),
      all: (...args) => this.execute(sql, 'all', args),
      run: (...args) => this.execute(sql, 'run', args),
    };
  }
  exec(sql) { return this.raw.exec(sql); }
  pragma(sql) { this.raw.exec('PRAGMA '+sql); }
  execute(sql, method, args) {
    const run = () => this.raw.prepare(sql.replace(/\s+FOR UPDATE\b/gi, ''))[method](...args);
    if (this.transactions.getStore() || this.pendingTransactions === 0) return run();
    return this.lock.then(run);
  }
  async close() { await this.lock; this.raw.close(); }
  transaction(fn) { return (...args) => {
    const current = this.transactions.getStore();
    if (current) return this.nestedTransaction(fn, args, current);
    const previous = this.lock;
    let release;
    this.lock = new Promise(resolve => { release = resolve; });
    this.pendingTransactions++;
    return (async () => {
      await previous;
      try {
        this.raw.exec('BEGIN IMMEDIATE');
        const result = await this.transactions.run({ savepoint: 0 }, () => fn(...args));
        this.raw.exec('COMMIT');
        return result;
      } catch (error) {
        this.raw.exec('ROLLBACK');
        throw error;
      } finally {
        this.pendingTransactions--;
        release();
      }
    })();
  }; }
  async nestedTransaction(fn, args, current) {
    const save = 'tx' + ++current.savepoint;
    this.raw.exec('SAVEPOINT ' + save);
    try {
      const result = await fn(...args);
      this.raw.exec('RELEASE ' + save);
      return result;
    } catch (error) {
      this.raw.exec('ROLLBACK TO ' + save);
      this.raw.exec('RELEASE ' + save);
      throw error;
    }
  }
};
