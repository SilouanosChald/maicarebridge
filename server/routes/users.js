

const express = require('express');
const crypto = require('crypto');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();

const ROLES = ['patient', 'doctor', 'clinic', 'admin'];

function checkEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}


function log(req, action) {
  db.prepare('INSERT INTO audit_log (at, user_name, action, patient_id) VALUES (?, ?, ?, ?)').run(new Date().toISOString(), req.user.name, action, null);
}


function toUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    name: row.name,
    role: row.role,
    active: row.active !== 0,
    lastLogin: row.last_login,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
  };
}


router.get('/users', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const rows = db.prepare('SELECT * FROM users ORDER BY role, name').all();
  const users = [];
  for (const row of rows) {
    users.push(toUser(row));
  }
  res.json(users);
});


router.post('/users', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const name = String(req.body.name || '').trim();
  const username = String(req.body.username || '').trim().toLowerCase();
  let email = String(req.body.email || '').trim().toLowerCase();
  const role = req.body.role;
  const password = req.body.password || '';

  if (!name || !username) {
    return res.status(400).json({ error: 'Συμπληρώστε όνομα και όνομα χρήστη' });
  }
  if (!ROLES.includes(role)) {
    return res.status(400).json({ error: 'Λάθος ρόλος' });
  }
  if (!email) {
    email = username.replace('dr.', '') + '@maicarebridge.cy'; 
  }
  if (!checkEmail(email)) {
    return res.status(400).json({ error: 'Το email δεν είναι σωστό' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Ο κωδικός θέλει τουλάχιστον 8 χαρακτήρες' });
  }
  const exists = db.prepare('SELECT id FROM users WHERE username = ? OR LOWER(email) = ?').get(username, email);
  if (exists) {
    return res.status(409).json({ error: 'Υπάρχει ήδη χρήστης με αυτό το όνομα χρήστη ή email' });
  }

  const id = 'u' + crypto.randomBytes(4).toString('hex');
  let patientId = null;
  let doctorId = null;

  if (role === 'patient') {
    patientId = 'p' + crypto.randomBytes(4).toString('hex');
    db.prepare("INSERT INTO patients (id, name, birth_date, sex, email, history, allergies, medications) VALUES (?, ?, ?, ?, ?, '[]', '[]', '[]')")
      .run(patientId, name, req.body.birthDate || null, req.body.sex || null, email);
  }
  if (role === 'doctor') {
    if (!req.body.specialty) {
      return res.status(400).json({ error: 'Διαλέξτε ειδικότητα για τον γιατρό' });
    }
    doctorId = 'd' + crypto.randomBytes(4).toString('hex');
    
    db.prepare("INSERT INTO doctors (id, name, specialty, online, hours, email) VALUES (?, ?, ?, 0, '{}', ?)")
      .run(doctorId, name, req.body.specialty, email);
  }

  db.prepare('INSERT INTO users (id, username, password, role, name, patient_id, doctor_id, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, username, database.hashPassword(password), role, name, patientId, doctorId, email);
  log(req, 'Νέος χρήστης: ' + username + ' (' + role + ')');

  res.json(toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)));
});


router.put('/users/:id', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Ο χρήστης δεν βρέθηκε' });
  }

  let name = row.name;
  if (req.body.name !== undefined) {
    name = String(req.body.name).trim();
  }
  let email = row.email;
  if (req.body.email !== undefined) {
    email = String(req.body.email).trim().toLowerCase();
  }
  let active = row.active;
  if (req.body.active !== undefined) {
    active = 0;
    if (req.body.active) {
      active = 1;
    }
  }

  if (!name) {
    return res.status(400).json({ error: 'Το όνομα δεν μπορεί να είναι κενό' });
  }
  if (!checkEmail(email)) {
    return res.status(400).json({ error: 'Το email δεν είναι σωστό' });
  }
  const other = db.prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?').get(email, row.id);
  if (other) {
    return res.status(409).json({ error: 'Το email το έχει ήδη άλλος χρήστης' });
  }
  
  if (row.id === req.user.id && active === 0) {
    return res.status(400).json({ error: 'Δεν μπορείτε να απενεργοποιήσετε τον δικό σας λογαριασμό' });
  }

  db.prepare('UPDATE users SET name = ?, email = ?, active = ? WHERE id = ?').run(name, email, active, row.id);
  
  if (row.patient_id) {
    db.prepare('UPDATE patients SET name = ? WHERE id = ?').run(name, row.patient_id);
  }
  if (row.doctor_id) {
    db.prepare('UPDATE doctors SET name = ? WHERE id = ?').run(name, row.doctor_id);
  }

  let what = 'Αλλαγή στοιχείων χρήστη: ' + row.username;
  if (active !== row.active) {
    if (active === 1) {
      what = 'Ενεργοποίηση χρήστη: ' + row.username;
    } else {
      what = 'Απενεργοποίηση χρήστη: ' + row.username;
    }
  }
  log(req, what);

  res.json(toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id)));
});


router.post('/users/:id/password', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Ο χρήστης δεν βρέθηκε' });
  }
  const password = req.body.password || '';
  if (password.length < 8) {
    return res.status(400).json({ error: 'Ο κωδικός θέλει τουλάχιστον 8 χαρακτήρες' });
  }
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(database.hashPassword(password), row.id);
  log(req, 'Νέος κωδικός για: ' + row.username);
  res.json({ ok: true });
});

module.exports = router;
