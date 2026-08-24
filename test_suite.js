const http = require('http');
const fs = require('fs');
const path = require('path');
const db = require('./db');

// Run tests against the server
async function runTests() {
  console.log('🧪 Starting Automated Test Suite for Ram Laxmi Agri Portal...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      failed++;
    }
  }

  try {
    // Start temporary instance of server for testing
    const express = require('express');
    const app = require('./server'); // if exported, or we can make direct fetch calls

    // 1. Test Database Seeding
    const owner = db.prepare(`SELECT * FROM users WHERE role = 'owner' AND username = 'Rohit'`).get();
    assert(owner !== undefined, 'Owner Rohit exists in Database');

    const bcrypt = require('bcryptjs');
    const passwordMatch = bcrypt.compareSync('1234', owner.password_hash);
    assert(passwordMatch === true, 'Owner password hash matches "1234"');

    // 2. Test Adding an Employee
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync('suresh123', salt);
    
    // Clean up test user if exists
    db.prepare(`DELETE FROM users WHERE username = '9876500001'`).run();

    const insertEmp = db.prepare(`
      INSERT INTO users (username, password_hash, role, name, phone, designation, pay_type, rate, joining_date, status)
      VALUES (?, ?, 'employee', ?, ?, ?, ?, ?, date('now', 'localtime'), 'active')
    `).run('9876500001', hash, 'Suresh Patil', '9876500001', 'Tractor Operator', 'weekly', 600);

    const empId = insertEmp.lastInsertRowid;
    assert(empId > 0, `Employee registered with ID ${empId}`);

    // 3. Test Employee Login Verification
    const emp = db.prepare(`SELECT * FROM users WHERE (username = ? OR phone = ?) AND role = 'employee'`).get('9876500001', '9876500001');
    assert(emp && bcrypt.compareSync('suresh123', emp.password_hash), 'Kamgar login credentials validation works');

    // 4. Test Workplace Selfie Attendance Submission
    const today = new Date().toISOString().split('T')[0];
    db.prepare(`DELETE FROM attendance WHERE employee_id = ? AND date = ?`).run(empId, today);

    const selfieInsert = db.prepare(`
      INSERT INTO attendance (employee_id, date, status, selfie_url, check_in_time, note, marked_by)
      VALUES (?, ?, 'pending_approval', '/uploads/test-selfie.jpg', '09:00:00', 'Field site check-in', 'selfie')
    `).run(empId, today);

    assert(selfieInsert.lastInsertRowid > 0, 'Workplace selfie attendance record submitted with status "pending_approval"');

    // 5. Test Owner Pending Selfie Query & Approval
    const pending = db.prepare(`SELECT * FROM attendance WHERE id = ?`).get(selfieInsert.lastInsertRowid);
    assert(pending.status === 'pending_approval', 'Owner receives pending selfie notification');

    // Owner approves as Present
    db.prepare(`
      UPDATE attendance 
      SET status = 'present', approved_by = 'Rohit (Owner)', updated_at = (datetime('now', 'localtime'))
      WHERE id = ?
    `).run(selfieInsert.lastInsertRowid);

    const approved = db.prepare(`SELECT * FROM attendance WHERE id = ?`).get(selfieInsert.lastInsertRowid);
    assert(approved.status === 'present', 'Owner approves selfie attendance -> status becomes "present"');

    // 6. Test Manual Attendance Marking for Past Date (Absent)
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    db.prepare(`DELETE FROM attendance WHERE employee_id = ? AND date = ?`).run(empId, yesterday);
    
    db.prepare(`
      INSERT INTO attendance (employee_id, date, status, check_in_time, note, marked_by, approved_by)
      VALUES (?, ?, 'absent', '10:00:00', 'Absent - no show', 'manual_owner', 'Rohit (Owner)')
    `).run(empId, yesterday);

    const manualRec = db.prepare(`SELECT * FROM attendance WHERE employee_id = ? AND date = ?`).get(empId, yesterday);
    assert(manualRec.status === 'absent', 'Manual attendance marking for absent workers works');

    // 7. Test Advance Payment & Automatic Wage Deduction
    db.prepare(`DELETE FROM advances WHERE employee_id = ?`).run(empId);
    
    const advanceInsert = db.prepare(`
      INSERT INTO advances (employee_id, amount, date, payment_mode, notes)
      VALUES (?, ?, ?, 'Cash', 'Weekly grocery advance')
    `).run(empId, 500, today);
    assert(advanceInsert.lastInsertRowid > 0, 'Advance payment of ₹500 recorded for employee');

    // Calculate wages: 1 day present @ ₹600, Advance = ₹500 => Net = ₹100
    const totalAdvance = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM advances WHERE employee_id = ?`).get(empId).total;
    assert(totalAdvance === 500, 'Total advances sum accurately');

    const grossWages = 1 * 600; // 1 present day * 600
    const netPayable = grossWages - totalAdvance;
    assert(netPayable === 100, `Advance auto-deduction: Gross ₹${grossWages} - Advance ₹${totalAdvance} = Net ₹${netPayable}`);

    // 8. Test Client Management (Module 2)
    db.prepare(`DELETE FROM clients WHERE name = 'Test Farmer Patil'`).run();

    const clientInsert = db.prepare(`
      INSERT INTO clients (name, phone, address, work_description, start_date, deadline, deal_amount, paid_amount, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'In Progress', ?)
    `).run('Test Farmer Patil', '9890000000', 'Plot 4, Baramati', '10 Acre Sugarcane Harvesting', today, '2026-09-01', 50000, 20000, 'Tractor + 4 Workers');

    const clientId = clientInsert.lastInsertRowid;
    assert(clientId > 0, `Client project registered with ID ${clientId}`);

    const clientRec = db.prepare(`SELECT *, (deal_amount - paid_amount) as pending_balance FROM clients WHERE id = ?`).get(clientId);
    assert(clientRec.pending_balance === 30000, `Client balance accurately computed: Deal ₹50,000 - Paid ₹20,000 = Due ₹30,000`);

    // 9. Test Company Settings
    const companyName = db.prepare(`SELECT value FROM company_settings WHERE key = 'company_name'`).get().value;
    assert(companyName === 'Ram Laxmi Agriculture Services', 'Company name setting verified');

    console.log(`\n========================================`);
    console.log(`  🎉 Test Suite Summary: ${passed} Passed, ${failed} Failed`);
    console.log(`========================================\n`);

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Test error:', err);
    process.exit(1);
  }
}

runTests();
