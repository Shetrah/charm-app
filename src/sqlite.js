// Node 22 built-in SQLite adapter; same synchronous interface used by this app.
const { DatabaseSync } = require('node:sqlite');
module.exports = class SQLite {
  constructor(file) { this.raw = new DatabaseSync(file); this.depth = 0; this.raw.exec('PRAGMA busy_timeout=5000'); }
  prepare(sql) { return this.raw.prepare(sql); }
  exec(sql) { return this.raw.exec(sql); }
  pragma(sql) { this.raw.exec('PRAGMA '+sql); }
  close() { this.raw.close(); }
  transaction(fn) { return (...args) => {
    const nested = this.depth>0, save = 'tx'+this.depth;
    this.raw.exec(nested?'SAVEPOINT '+save:'BEGIN IMMEDIATE'); this.depth++;
    try { const r=fn(...args); this.raw.exec(nested?'RELEASE '+save:'COMMIT'); return r; }
    catch(e) { this.raw.exec(nested?'ROLLBACK TO '+save+'; RELEASE '+save:'ROLLBACK'); throw e; }
    finally { this.depth--; }
  }; }
};
