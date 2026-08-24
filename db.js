const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'data.db');
const db = new Database(dbPath);

// Enable Foreign Keys & WAL mode for performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDb() {
  // 1. Users table (Owner & Employees)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner', 'employee')),
      name TEXT NOT NULL,
      phone TEXT,
      designation TEXT DEFAULT 'Field Worker',
      pay_type TEXT DEFAULT 'weekly' CHECK(pay_type IN ('daily', 'weekly', 'monthly')),
      rate REAL DEFAULT 500,
      joining_date TEXT,
      status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive')),
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  // 2. Attendance table
  db.exec(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('present', 'absent', 'half_day', 'pending_approval', 'rejected')),
      selfie_url TEXT,
      check_in_time TEXT,
      note TEXT,
      marked_by TEXT DEFAULT 'manual' CHECK(marked_by IN ('selfie', 'manual_owner', 'manual_employee')),
      approved_by TEXT,
      updated_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (employee_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(employee_id, date)
    );
  `);

  // 3. Advances table
  db.exec(`
    CREATE TABLE IF NOT EXISTS advances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      payment_mode TEXT DEFAULT 'Cash',
      notes TEXT,
      is_deducted INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (employee_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // 4. Clients table (Module 2: Client Management)
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      work_description TEXT,
      start_date TEXT,
      deadline TEXT,
      deal_amount REAL DEFAULT 0,
      paid_amount REAL DEFAULT 0,
      status TEXT DEFAULT 'In Progress' CHECK(status IN ('In Progress', 'Completed', 'On Hold')),
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  // 5. Company info / Settings
  db.exec(`
    CREATE TABLE IF NOT EXISTS company_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // Seed default Owner if not exists: ID Rohit, Password 1234
  const owner = db.prepare(`SELECT * FROM users WHERE role = 'owner'`).get();
  if (!owner) {
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync('1234', salt);
    db.prepare(`
      INSERT INTO users (username, password_hash, role, name, phone, designation, pay_type, rate, joining_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, date('now', 'localtime'))
    `).run('Rohit', hash, 'owner', 'Rohit', '9876543210', 'Proprietor & Director', 'monthly', 0);
    console.log('Seeded Owner user: Rohit / 1234');
  }

  // Seed Company profile defaults
  const settingsCount = db.prepare(`SELECT COUNT(*) as count FROM company_settings`).get();
  if (settingsCount.count === 0) {
    const insertSetting = db.prepare(`INSERT OR REPLACE INTO company_settings (key, value) VALUES (?, ?)`);
    insertSetting.run('company_name', 'Ram Laxmi Agriculture Services');
    insertSetting.run('marathi_name', 'राम लक्ष्मी कृषी सेवा');
    insertSetting.run('owner_name', 'Rohit');
    insertSetting.run('contact_phone', '+91 98765 43210');
    insertSetting.run('email', 'contact@ramlaxmiagri.com');
    insertSetting.run('address', 'Near APMC Market, Agriculture Hub, Maharashtra, India');
    insertSetting.run('services', 'Tractor Services, Crop Harvesting, Labor Contracting, Drip Irrigation & Farm Machinery');
    console.log('Seeded company profile settings');
  }
}

initDb();

module.exports = db;
