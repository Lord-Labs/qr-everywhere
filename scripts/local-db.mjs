import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function openLocalDatabase(filename = ':memory:') {
  const sqlite = new DatabaseSync(filename);
  sqlite.exec('PRAGMA foreign_keys=ON');
  sqlite.exec(readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_accounts.sql', import.meta.url), 'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0003_google.sql', import.meta.url), 'utf8'));

  function prepare(sql) {
    const statement = sqlite.prepare(sql);
    return wrap([]);
    function wrap(values) {
      return {
        bind: (...args) => wrap(args.map((argument) => argument instanceof ArrayBuffer ? new Uint8Array(argument) : argument)),
        first: async () => statement.get(...values) ?? null,
        all: async () => ({ results: statement.all(...values) }),
        run: async () => ({ meta: { changes: statement.run(...values).changes } }),
        execute: () => {
          if (/^SELECT\b/i.test(sql)) return { results: statement.all(...values) };
          return { meta: { changes: statement.run(...values).changes } };
        },
      };
    }
  }

  return {
    prepare,
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
    close: () => sqlite.close(),
  };
}
