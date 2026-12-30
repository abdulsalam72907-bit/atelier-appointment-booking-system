const fs = require("node:fs");
const path = require("node:path");
const initSqlJs = require("sql.js");

async function createDatabase(filename) {
  const SQL = await initSqlJs();
  let raw;

  if (filename !== ":memory:" && fs.existsSync(filename)) {
    raw = new SQL.Database(new Uint8Array(fs.readFileSync(filename)));
  } else {
    raw = new SQL.Database();
  }

  function persist() {
    if (filename !== ":memory:") {
      fs.mkdirSync(path.dirname(filename), { recursive: true });
      fs.writeFileSync(filename, Buffer.from(raw.export()));
    }
  }

  const db = {
    exec(sql) {
      raw.exec(sql);
      persist();
    },
    prepare(sql) {
      return {
        all(...params) {
          const statement = raw.prepare(sql);
          try {
            statement.bind(params);
            const rows = [];
            while (statement.step()) rows.push(statement.getAsObject());
            return rows;
          } finally {
            statement.free();
          }
        },
        get(...params) {
          const statement = raw.prepare(sql);
          try {
            statement.bind(params);
            return statement.step() ? statement.getAsObject() : undefined;
          } finally {
            statement.free();
          }
        },
        run(...params) {
          try {
            raw.run(sql, params);
            const changes = raw.getRowsModified();
            persist();
            return { changes };
          } catch (error) {
            if (/UNIQUE constraint failed|PRIMARY KEY must be unique/i.test(error.message)) {
              error.code = "SQLITE_CONSTRAINT_UNIQUE";
            }
            throw error;
          }
        }
      };
    },
    close() {
      persist();
      raw.close();
    }
  };

  db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      booking_date TEXT NOT NULL,
      booking_time TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CONSTRAINT unique_appointment_slot UNIQUE (booking_date, booking_time)
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(booking_date);
  `);

  return db;
}

module.exports = { createDatabase };
