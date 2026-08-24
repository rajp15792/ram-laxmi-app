const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'ram_laxmi_agri_super_secret_key_2026';

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer configuration for selfie uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, 'selfie-' + uniqueSuffix + ext);
  }
});
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Helper: Authentication Middleware
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Please log in' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}

// Helper: Require Owner Role
function requireOwner(req, res, next) {
  if (req.user && req.user.role === 'owner') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied: Owner privileges required' });
  }
}

// Helper: Get local current date in YYYY-MM-DD
function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper: Get local current time in HH:MM:SS
function getLocalTime() {
  const now = new Date();
  return now.toTimeString().split(' ')[0];
}

// ==========================================
// 1. AUTHENTICATION ROUTES
// ==========================================

// Owner Login (Rohit / 1234)
app.post('/api/auth/owner-login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db.prepare(`SELECT * FROM users WHERE LOWER(username) = LOWER(?) AND role = 'owner'`).get(username.trim());
  if (!user) {
    return res.status(401).json({ error: 'Invalid Owner ID or Password' });
  }

  const isValid = bcrypt.compareSync(password, user.password_hash);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid Owner ID or Password' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    message: 'Owner login successful',
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      designation: user.designation
    }
  });
});

// Employee Login ("Ram laxmi Kamgar login")
app.post('/api/auth/employee-login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Phone number / ID and password are required' });
  }

  const query = `
    SELECT * FROM users 
    WHERE (LOWER(username) = LOWER(?) OR phone = ?) AND role = 'employee' AND status = 'active'
  `;
  const user = db.prepare(query).get(username.trim(), username.trim());
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid Employee ID/Phone or Password (or inactive account)' });
  }

  const isValid = bcrypt.compareSync(password, user.password_hash);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid Employee ID/Phone or Password' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    message: 'Kamgar login successful',
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      designation: user.designation,
      pay_type: user.pay_type,
      rate: user.rate
    }
  });
});

// Get Current Logged In Profile
app.get('/api/auth/me', authenticate, (req, res) => {
  const user = db.prepare(`SELECT id, username, role, name, phone, designation, pay_type, rate, joining_date, status FROM users WHERE id = ?`).get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ user });
});

// ==========================================
// 2. OWNER DASHBOARD & STATS
// ==========================================

app.get('/api/owner/dashboard', authenticate, requireOwner, (req, res) => {
  const today = getLocalDate();
  const currentMonth = today.substring(0, 7); // YYYY-MM

  // Total active workers
  const totalEmployees = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'employee' AND status = 'active'`).get().count;

  // On-site workers today (present or half_day)
  const onSiteToday = db.prepare(`
    SELECT COUNT(*) as count FROM attendance 
    WHERE date = ? AND status IN ('present', 'half_day')
  `).get(today).count;

  // Pending selfie attendance requests
  const pendingSelfiesCount = db.prepare(`
    SELECT COUNT(*) as count FROM attendance 
    WHERE status = 'pending_approval'
  `).get().count;

  // Advances issued this month
  const monthlyAdvances = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total FROM advances 
    WHERE strftime('%Y-%m', date) = ?
  `).get(currentMonth).total;

  // Active client contracts
  const activeClients = db.prepare(`
    SELECT COUNT(*) as count FROM clients WHERE status = 'In Progress'
  `).get().count;

  // Recent 5 Pending Selfies
  const pendingSelfies = db.prepare(`
    SELECT a.id, a.employee_id, a.date, a.status, a.selfie_url, a.check_in_time, a.note,
           u.name as employee_name, u.phone as employee_phone, u.designation
    FROM attendance a
    JOIN users u ON a.employee_id = u.id
    WHERE a.status = 'pending_approval'
    ORDER BY a.id DESC
    LIMIT 10
  `).all();

  // Today's summary list of all workers and their attendance status
  const employeesToday = db.prepare(`
    SELECT u.id, u.name, u.phone, u.designation, u.pay_type, u.rate,
           COALESCE(a.status, 'unmarked') as today_status,
           a.check_in_time, a.selfie_url, a.note, a.id as attendance_id
    FROM users u
    LEFT JOIN attendance a ON u.id = a.employee_id AND a.date = ?
    WHERE u.role = 'employee' AND u.status = 'active'
    ORDER BY u.name ASC
  `).all(today);

  res.json({
    today,
    stats: {
      totalEmployees,
      onSiteToday,
      pendingSelfiesCount,
      monthlyAdvances,
      activeClients
    },
    pendingSelfies,
    employeesToday
  });
});

// ==========================================
// 3. STAFF & ATTENDANCE MANAGEMENT (Module 1)
// ==========================================

// List all employees
app.get('/api/employees', authenticate, requireOwner, (req, res) => {
  const today = getLocalDate();
  const currentMonth = today.substring(0, 7);

  const employees = db.prepare(`
    SELECT u.id, u.username, u.name, u.phone, u.designation, u.pay_type, u.rate, u.joining_date, u.status, u.created_at,
           COALESCE(a.status, 'unmarked') as today_status,
           COALESCE(adv.total_advance, 0) as total_advance_month
    FROM users u
    LEFT JOIN attendance a ON u.id = a.employee_id AND a.date = ?
    LEFT JOIN (
      SELECT employee_id, SUM(amount) as total_advance
      FROM advances
      WHERE strftime('%Y-%m', date) = ?
      GROUP BY employee_id
    ) adv ON u.id = adv.employee_id
    WHERE u.role = 'employee'
    ORDER BY u.status ASC, u.name ASC
  `).all(today, currentMonth);

  res.json({ employees });
});

// Add new employee
app.post('/api/employees', authenticate, requireOwner, (req, res) => {
  const { username, password, name, phone, designation, pay_type, rate, joining_date } = req.body;

  if (!username || !password || !name) {
    return res.status(400).json({ error: 'ID/Username, password, and employee name are required' });
  }

  // Check unique username
  const existing = db.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?)`).get(username.trim());
  if (existing) {
    return res.status(400).json({ error: 'This ID/Phone is already registered for another employee' });
  }

  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync(password.trim(), salt);

  const insert = db.prepare(`
    INSERT INTO users (username, password_hash, role, name, phone, designation, pay_type, rate, joining_date, status)
    VALUES (?, ?, 'employee', ?, ?, ?, ?, ?, ?, 'active')
  `);

  const result = insert.run(
    username.trim(),
    hash,
    name.trim(),
    phone ? phone.trim() : username.trim(),
    designation || 'Field Worker',
    pay_type || 'weekly',
    Number(rate) || 500,
    joining_date || getLocalDate()
  );

  res.status(201).json({
    message: 'Employee added successfully',
    employeeId: result.lastInsertRowid
  });
});

// Update employee
app.put('/api/employees/:id', authenticate, requireOwner, (req, res) => {
  const employeeId = req.params.id;
  const { username, password, name, phone, designation, pay_type, rate, status, joining_date } = req.body;

  const employee = db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'employee'`).get(employeeId);
  if (!employee) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  if (username && username.trim().toLowerCase() !== employee.username.toLowerCase()) {
    const existing = db.prepare(`SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?`).get(username.trim(), employeeId);
    if (existing) {
      return res.status(400).json({ error: 'Username/ID already taken' });
    }
  }

  let hash = employee.password_hash;
  if (password && password.trim() !== '') {
    const salt = bcrypt.genSaltSync(10);
    hash = bcrypt.hashSync(password.trim(), salt);
  }

  db.prepare(`
    UPDATE users 
    SET username = ?, password_hash = ?, name = ?, phone = ?, designation = ?, pay_type = ?, rate = ?, status = ?, joining_date = ?
    WHERE id = ?
  `).run(
    username ? username.trim() : employee.username,
    hash,
    name ? name.trim() : employee.name,
    phone !== undefined ? phone.trim() : employee.phone,
    designation || employee.designation,
    pay_type || employee.pay_type,
    rate !== undefined ? Number(rate) : employee.rate,
    status || employee.status,
    joining_date || employee.joining_date,
    employeeId
  );

  res.json({ message: 'Employee updated successfully' });
});

// Delete employee
app.delete('/api/employees/:id', authenticate, requireOwner, (req, res) => {
  const employeeId = req.params.id;
  db.prepare(`DELETE FROM users WHERE id = ? AND role = 'employee'`).run(employeeId);
  res.json({ message: 'Employee deleted successfully' });
});

// Get Employee Monthly Calendar & Attendance Detail (for Owner & Employee)
app.get('/api/employees/:id/calendar', authenticate, (req, res) => {
  const employeeId = req.params.id;
  
  // Security check: If employee is logged in, they can only see their own calendar
  if (req.user.role === 'employee' && req.user.id != employeeId) {
    return res.status(403).json({ error: 'Unauthorized to view another worker\'s calendar' });
  }

  const employee = db.prepare(`SELECT id, name, phone, designation, pay_type, rate, joining_date FROM users WHERE id = ?`).get(employeeId);
  if (!employee) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  const monthParam = req.query.month || getLocalDate().substring(0, 7); // e.g. '2026-08'
  
  const records = db.prepare(`
    SELECT id, date, status, selfie_url, check_in_time, note, marked_by, approved_by, updated_at
    FROM attendance
    WHERE employee_id = ? AND strftime('%Y-%m', date) = ?
    ORDER BY date ASC
  `).all(employeeId, monthParam);

  // Calculate monthly stats
  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let pendingDays = 0;

  records.forEach(r => {
    if (r.status === 'present') presentDays++;
    else if (r.status === 'half_day') halfDays++;
    else if (r.status === 'absent') absentDays++;
    else if (r.status === 'pending_approval') pendingDays++;
  });

  const effectiveWorkedDays = presentDays + (halfDays * 0.5);

  // Advances in this month
  const advances = db.prepare(`
    SELECT id, amount, date, payment_mode, notes, is_deducted, created_at
    FROM advances
    WHERE employee_id = ? AND strftime('%Y-%m', date) = ?
    ORDER BY date DESC
  `).all(employeeId, monthParam);

  const totalAdvance = advances.reduce((sum, item) => sum + Number(item.amount), 0);

  // Salary Calculation
  let grossSalary = 0;
  if (employee.pay_type === 'daily' || employee.pay_type === 'weekly') {
    grossSalary = effectiveWorkedDays * Number(employee.rate);
  } else if (employee.pay_type === 'monthly') {
    // Standard monthly prorate (assuming standard 26 or 30 working days or fixed base)
    // Rate is monthly base wage
    grossSalary = (effectiveWorkedDays / 26) * Number(employee.rate);
    if (grossSalary > Number(employee.rate)) grossSalary = Number(employee.rate);
  }

  const netPayable = Math.max(0, grossSalary - totalAdvance);

  res.json({
    employee,
    month: monthParam,
    stats: {
      presentDays,
      halfDays,
      absentDays,
      pendingDays,
      effectiveWorkedDays
    },
    salary: {
      rate: employee.rate,
      payType: employee.pay_type,
      grossSalary: Math.round(grossSalary),
      totalAdvance: Math.round(totalAdvance),
      netPayable: Math.round(netPayable)
    },
    attendance: records,
    advances
  });
});

// ==========================================
// 4. ATTENDANCE & SELFIE CAPTURE SYSTEM
// ==========================================

// Workplace Selfie Upload (Employee Action)
app.post('/api/attendance/selfie', authenticate, upload.single('selfie'), (req, res) => {
  if (req.user.role !== 'employee') {
    return res.status(403).json({ error: 'Selfie check-in is meant for employees' });
  }

  const employeeId = req.user.id;
  const today = getLocalDate();
  const currentTime = getLocalTime();
  const note = req.body.note || 'Workplace Selfie Check-in';

  if (!req.file) {
    return res.status(400).json({ error: 'Selfie photo is required' });
  }

  const selfieUrl = `/uploads/${req.file.filename}`;

  // Check if attendance already exists for today
  const existing = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND date = ?`).get(employeeId, today);

  if (existing) {
    if (existing.status === 'present') {
      return res.status(400).json({ error: 'Attendance already approved as Present for today!' });
    }
    // Update existing entry with new selfie for re-review
    db.prepare(`
      UPDATE attendance 
      SET status = 'pending_approval', selfie_url = ?, check_in_time = ?, note = ?, marked_by = 'selfie', updated_at = (datetime('now', 'localtime'))
      WHERE id = ?
    `).run(selfieUrl, currentTime, note, existing.id);
  } else {
    // Insert new pending attendance
    db.prepare(`
      INSERT INTO attendance (employee_id, date, status, selfie_url, check_in_time, note, marked_by)
      VALUES (?, ?, 'pending_approval', ?, ?, ?, 'selfie')
    `).run(employeeId, today, selfieUrl, currentTime, note);
  }

  res.json({
    message: 'Selfie uploaded successfully! Notification sent to Owner Rohit for approval.',
    status: 'pending_approval',
    date: today,
    time: currentTime,
    selfieUrl
  });
});

// Pending Selfies List (for Owner)
app.get('/api/attendance/pending-selfies', authenticate, requireOwner, (req, res) => {
  const pending = db.prepare(`
    SELECT a.id, a.employee_id, a.date, a.status, a.selfie_url, a.check_in_time, a.note,
           u.name as employee_name, u.phone as employee_phone, u.designation, u.pay_type, u.rate
    FROM attendance a
    JOIN users u ON a.employee_id = u.id
    WHERE a.status = 'pending_approval'
    ORDER BY a.id DESC
  `).all();

  res.json({ pending });
});

// Approve or Reject Selfie Attendance (Owner Action)
app.post('/api/attendance/approve-selfie', authenticate, requireOwner, (req, res) => {
  const { attendance_id, action, note } = req.body;
  // action: 'present' | 'half_day' | 'rejected'

  if (!attendance_id || !action) {
    return res.status(400).json({ error: 'Attendance ID and action are required' });
  }

  if (!['present', 'half_day', 'rejected'].includes(action)) {
    return res.status(400).json({ error: 'Invalid action. Allowed: present, half_day, rejected' });
  }

  const record = db.prepare(`SELECT * FROM attendance WHERE id = ?`).get(attendance_id);
  if (!record) {
    return res.status(404).json({ error: 'Attendance record not found' });
  }

  db.prepare(`
    UPDATE attendance 
    SET status = ?, approved_by = 'Rohit (Owner)', note = COALESCE(?, note), updated_at = (datetime('now', 'localtime'))
    WHERE id = ?
  `).run(action, note, attendance_id);

  res.json({
    message: `Attendance marked as ${action.toUpperCase()} successfully`,
    attendance_id,
    status: action
  });
});

// Manual Attendance Marker (Owner marks single or bulk for employees without phones)
app.post('/api/attendance/manual-mark', authenticate, requireOwner, (req, res) => {
  const { date, entries } = req.body;
  // entries: [ { employee_id, status: 'present'|'absent'|'half_day'|'rejected', note } ]

  if (!date || !entries || !Array.isArray(entries)) {
    return res.status(400).json({ error: 'Date and entries array are required' });
  }

  const currentTime = getLocalTime();
  const upsert = db.prepare(`
    INSERT INTO attendance (employee_id, date, status, check_in_time, note, marked_by, approved_by)
    VALUES (?, ?, ?, ?, ?, 'manual_owner', 'Rohit (Owner)')
    ON CONFLICT(employee_id, date) DO UPDATE SET
      status = excluded.status,
      note = excluded.note,
      marked_by = 'manual_owner',
      approved_by = 'Rohit (Owner)',
      updated_at = (datetime('now', 'localtime'))
  `);

  const markTransaction = db.transaction((items) => {
    for (const item of items) {
      if (item.employee_id && item.status) {
        upsert.run(item.employee_id, date, item.status, currentTime, item.note || 'Manually marked by Owner');
      }
    }
  });

  markTransaction(entries);

  res.json({ message: `Successfully updated attendance for ${entries.length} employees on ${date}` });
});

// Get Attendance for a Specific Date
app.get('/api/attendance/daily', authenticate, requireOwner, (req, res) => {
  const targetDate = req.query.date || getLocalDate();

  const list = db.prepare(`
    SELECT u.id as employee_id, u.name, u.phone, u.designation, u.pay_type, u.rate,
           COALESCE(a.status, 'unmarked') as status,
           a.id as attendance_id, a.selfie_url, a.check_in_time, a.note, a.marked_by
    FROM users u
    LEFT JOIN attendance a ON u.id = a.employee_id AND a.date = ?
    WHERE u.role = 'employee' AND u.status = 'active'
    ORDER BY u.name ASC
  `).all(targetDate);

  res.json({ date: targetDate, attendance: list });
});

// ==========================================
// 5. ADVANCE PAYMENT MANAGEMENT
// ==========================================

// Get Advances List
app.get('/api/advances', authenticate, requireOwner, (req, res) => {
  const monthParam = req.query.month; // Optional YYYY-MM
  let query = `
    SELECT adv.id, adv.employee_id, adv.amount, adv.date, adv.payment_mode, adv.notes, adv.is_deducted, adv.created_at,
           u.name as employee_name, u.phone as employee_phone, u.designation
    FROM advances adv
    JOIN users u ON adv.employee_id = u.id
  `;
  const params = [];

  if (monthParam) {
    query += ` WHERE strftime('%Y-%m', adv.date) = ?`;
    params.push(monthParam);
  }

  query += ` ORDER BY adv.date DESC, adv.id DESC`;

  const advances = db.prepare(query).all(...params);
  res.json({ advances });
});

// Record New Advance Payment
app.post('/api/advances', authenticate, requireOwner, (req, res) => {
  const { employee_id, amount, date, payment_mode, notes } = req.body;

  if (!employee_id || !amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Valid employee and positive advance amount are required' });
  }

  const emp = db.prepare(`SELECT id, name FROM users WHERE id = ? AND role = 'employee'`).get(employee_id);
  if (!emp) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  const insert = db.prepare(`
    INSERT INTO advances (employee_id, amount, date, payment_mode, notes)
    VALUES (?, ?, ?, ?, ?)
  `);

  const result = insert.run(
    employee_id,
    Number(amount),
    date || getLocalDate(),
    payment_mode || 'Cash',
    notes || 'Advance payment'
  );

  res.status(201).json({
    message: `Advance payment of ₹${amount} recorded for ${emp.name}`,
    advanceId: result.lastInsertRowid
  });
});

// Delete / Void Advance Payment
app.delete('/api/advances/:id', authenticate, requireOwner, (req, res) => {
  const advanceId = req.params.id;
  db.prepare(`DELETE FROM advances WHERE id = ?`).run(advanceId);
  res.json({ message: 'Advance payment record removed successfully' });
});

// ==========================================
// 6. CLIENT MANAGEMENT (Module 2)
// ==========================================

// Get All Clients
app.get('/api/clients', authenticate, requireOwner, (req, res) => {
  const clients = db.prepare(`
    SELECT id, name, phone, address, work_description, start_date, deadline, deal_amount, paid_amount,
           (deal_amount - paid_amount) as pending_balance,
           status, notes, created_at
    FROM clients
    ORDER BY id DESC
  `).all();

  res.json({ clients });
});

// Add New Client
app.post('/api/clients', authenticate, requireOwner, (req, res) => {
  const { name, phone, address, work_description, start_date, deadline, deal_amount, paid_amount, status, notes } = req.body;

  if (!name || !work_description) {
    return res.status(400).json({ error: 'Client Name and Work Description are required' });
  }

  const insert = db.prepare(`
    INSERT INTO clients (name, phone, address, work_description, start_date, deadline, deal_amount, paid_amount, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = insert.run(
    name.trim(),
    phone ? phone.trim() : '',
    address ? address.trim() : '',
    work_description.trim(),
    start_date || getLocalDate(),
    deadline || '',
    Number(deal_amount) || 0,
    Number(paid_amount) || 0,
    status || 'In Progress',
    notes || ''
  );

  res.status(201).json({
    message: 'Client project added successfully',
    clientId: result.lastInsertRowid
  });
});

// Update Client
app.put('/api/clients/:id', authenticate, requireOwner, (req, res) => {
  const clientId = req.params.id;
  const { name, phone, address, work_description, start_date, deadline, deal_amount, paid_amount, status, notes } = req.body;

  const client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(clientId);
  if (!client) {
    return res.status(404).json({ error: 'Client not found' });
  }

  db.prepare(`
    UPDATE clients
    SET name = ?, phone = ?, address = ?, work_description = ?, start_date = ?, deadline = ?, deal_amount = ?, paid_amount = ?, status = ?, notes = ?
    WHERE id = ?
  `).run(
    name ? name.trim() : client.name,
    phone !== undefined ? phone.trim() : client.phone,
    address !== undefined ? address.trim() : client.address,
    work_description ? work_description.trim() : client.work_description,
    start_date || client.start_date,
    deadline !== undefined ? deadline : client.deadline,
    deal_amount !== undefined ? Number(deal_amount) : client.deal_amount,
    paid_amount !== undefined ? Number(paid_amount) : client.paid_amount,
    status || client.status,
    notes !== undefined ? notes : client.notes,
    clientId
  );

  res.json({ message: 'Client details updated successfully' });
});

// Delete Client
app.delete('/api/clients/:id', authenticate, requireOwner, (req, res) => {
  const clientId = req.params.id;
  db.prepare(`DELETE FROM clients WHERE id = ?`).run(clientId);
  res.json({ message: 'Client record deleted successfully' });
});

// ==========================================
// 7. COMPANY PROFILE & SETTINGS
// ==========================================

app.get('/api/company', (req, res) => {
  const rows = db.prepare(`SELECT key, value FROM company_settings`).all();
  const settings = {};
  rows.forEach(r => {
    settings[r.key] = r.value;
  });
  res.json({ company: settings });
});

app.put('/api/company', authenticate, requireOwner, (req, res) => {
  const settings = req.body;
  const insert = db.prepare(`INSERT OR REPLACE INTO company_settings (key, value) VALUES (?, ?)`);

  const updateTx = db.transaction((obj) => {
    for (const [key, value] of Object.entries(obj)) {
      insert.run(key, String(value));
    }
  });

  updateTx(settings);
  res.json({ message: 'Company settings updated successfully' });
});

// Serve frontend for all unmatched routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`  🌾 Ram Laxmi Agriculture Services & Kamgar Portal`);
  console.log(`  🚀 Server running at http://localhost:${PORT}`);
  console.log(`  👑 Owner Login: ID "Rohit" | Password "1234"`);
  console.log(`=================================================`);
});
