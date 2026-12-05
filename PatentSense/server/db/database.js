const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.PATENTSENSE_DB_PATH || path.join(__dirname, 'patentsense.db');

let db;
const dbInitializedPromise = new Promise((resolve, reject) => {
  db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
      console.error('Error opening database:', err.message);
      reject(err);
    } else {
      console.log('Connected to the SQLite database.');
      createTables(resolve, reject);
    }
  });
});

function createTables(resolve, reject) {
  db.serialize(() => {
    // Create users table
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        organization TEXT DEFAULT '',
        research_interests TEXT DEFAULT '[]',
        theme TEXT DEFAULT 'dark',
        notifications INTEGER DEFAULT 1,
        language TEXT DEFAULT 'en',
        two_factor_enabled INTEGER NOT NULL DEFAULT 0,
        two_factor_secret TEXT,
        two_factor_setup_secret TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create reference patents database
    db.run(`
      CREATE TABLE IF NOT EXISTS patents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        patent_number TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        abstract TEXT NOT NULL,
        description TEXT NOT NULL,
        inventors TEXT,
        assignee TEXT,
        filing_date TEXT,
        category TEXT
      )
    `);

    // Create analysis history table
    db.run(`
      CREATE TABLE IF NOT EXISTS analysis_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        abstract TEXT NOT NULL,
        claims TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL,
        technology_domain TEXT,
        keywords TEXT,
        novelty_score REAL NOT NULL,
        similarity_percentage REAL NOT NULL,
        ai_summary TEXT NOT NULL,
        closest_patent_id INTEGER,
        raw_results_json TEXT NOT NULL,
        is_favorite INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (closest_patent_id) REFERENCES patents(id)
      )
    `);

    // Create saved_patents table (user bookmarks)
    db.run(`
      CREATE TABLE IF NOT EXISTS saved_patents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        patent_id INTEGER NOT NULL,
        saved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (patent_id) REFERENCES patents(id),
        UNIQUE(user_id, patent_id)
      )
    `);

    // Create activity_logs table (real system event log)
    db.run(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        level TEXT NOT NULL DEFAULT 'INFO',
        message TEXT NOT NULL,
        user_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `, (err) => {
      if (err) reject(err);
      else db.run(`
        CREATE TABLE IF NOT EXISTS admin_notification_reads (
          activity_log_id INTEGER NOT NULL,
          admin_user_id INTEGER NOT NULL,
          read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (activity_log_id, admin_user_id),
          FOREIGN KEY (activity_log_id) REFERENCES activity_logs(id) ON DELETE CASCADE,
          FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `, notificationMigrationError => {
        if (notificationMigrationError) return reject(notificationMigrationError);
        migrateUserSecurityColumns()
        .then(() => migrateAnalysisClaimsColumn())
        .then(() => db.run(`
          CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at DATETIME NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
          )
        `, (migrationError) => {
          if (migrationError) reject(migrationError);
          else {
            db.run(`
              CREATE TABLE IF NOT EXISTS two_factor_recovery_codes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                code_hash TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, code_hash),
                FOREIGN KEY (user_id) REFERENCES users(id)
              )
            `, (recoveryMigrationError) => {
              if (recoveryMigrationError) reject(recoveryMigrationError);
              else {
                console.log('Database schemas verified and initialized.');
                resolve();
              }
            });
          }
        }))
        .catch(reject);
      });
    });
  });
}

function migrateAnalysisClaimsColumn() {
  return new Promise((resolve, reject) => {
    db.all('PRAGMA table_info(analysis_history)', (err, columns) => {
      if (err) return reject(err);
      if (columns.some(column => column.name === 'claims')) return resolve();
      db.run('ALTER TABLE analysis_history ADD COLUMN claims TEXT NOT NULL DEFAULT \'\'', migrationError => {
        if (migrationError) return reject(migrationError);
        resolve();
      });
    });
  });
}

function migrateUserSecurityColumns() {
  return new Promise((resolve, reject) => {
    db.all('PRAGMA table_info(users)', (err, columns) => {
      if (err) return reject(err);
      const existing = new Set(columns.map(column => column.name));
      const migrations = [
        ['two_factor_enabled', 'INTEGER NOT NULL DEFAULT 0'],
        ['two_factor_secret', 'TEXT'],
        ['two_factor_setup_secret', 'TEXT']
      ];
      const missing = migrations.filter(([name]) => !existing.has(name));
      if (missing.length === 0) return resolve();

      const addNextColumn = () => {
        if (missing.length === 0) return resolve();
        const [name, definition] = missing.shift();
        db.run(`ALTER TABLE users ADD COLUMN ${name} ${definition}`, (migrationError) => {
          if (migrationError) return reject(migrationError);
          addNextColumn();
        });
      };
      addNextColumn();
    });
  });
}

// Promisified query wrappers that block until database initialization is complete
const run = (sql, params = []) => {
  return dbInitializedPromise.then(() => {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  });
};

const get = (sql, params = []) => {
  return dbInitializedPromise.then(() => {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  });
};

const all = (sql, params = []) => {
  return dbInitializedPromise.then(() => {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  });
};

const exec = (sql) => {
  return dbInitializedPromise.then(() => new Promise((resolve, reject) => {
    db.exec(sql, (err) => err ? reject(err) : resolve());
  }));
};

module.exports = {
  db,
  dbInitializedPromise,
  run,
  get,
  all,
  exec
};
