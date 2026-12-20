


const crypto = require('crypto');
const database = require('./db');
const db = database.db;

const sessions = {}; 


function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    role: row.role,
    name: row.name,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    email: row.email,
  };
}

function login(username, password) {
  if (!username) {
    username = '';
  }
  username = String(username).trim().toLowerCase();

  
  const row = db.prepare('SELECT * FROM users WHERE username = ? OR LOWER(email) = ?').get(username, username);
  if (!row) {
    return null;
  }
  if (!database.checkPassword(password, row.password)) {
    return null;
  }
  if (row.active === 0) {
    return { error: 'Ο λογαριασμός έχει απενεργοποιηθεί. Επικοινωνήστε με τη γραμματεία.' };
  }

  db.prepare('UPDATE users SET last_login = ? WHERE id = ?').run(new Date().toISOString(), row.id);

  const token = crypto.randomBytes(24).toString('hex');
  sessions[token] = row.id;
  return { token: token, user: publicUser(row) };
}

function logout(token) {
  delete sessions[token];
}



function requireLogin(req, res, next) {
  let token = '';
  if (req.headers.authorization) {
    token = req.headers.authorization.replace('Bearer ', '');
  }

  const userId = sessions[token];
  let row = null;
  if (userId) {
    row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  }
  if (!row || row.active === 0) {
    return res.status(401).json({ error: 'Πρέπει να συνδεθείτε ξανά' });
  }

  req.user = publicUser(row);
  req.token = token;
  next();
}



function requireRole(role1, role2) {
  return function (req, res, next) {
    if (req.user.role !== role1 && req.user.role !== role2) {
      return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
    }
    next();
  };
}



function doctorPatientIds(doctorId) {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();
  const sql = `SELECT DISTINCT patient_id FROM appointments
    WHERE doctor_id = ? AND (status IN ('booked', 'live') OR (status = 'done' AND starts_at >= ?))`;
  const rows = db.prepare(sql).all(doctorId, threeMonthsAgo);

  const ids = [];
  for (const row of rows) {
    ids.push(row.patient_id);
  }
  return ids;
}




function canSeePatient(req, patientId) {
  if (req.user.role === 'patient') {
    return req.user.patientId === patientId;
  }

  if (req.user.role === 'doctor') {
    const myPatients = doctorPatientIds(req.user.doctorId);
    if (myPatients.includes(patientId)) {
      const now = new Date().toISOString();
      const action = req.method + ' ' + req.path;
      db.prepare('INSERT INTO audit_log (at, user_name, action, patient_id) VALUES (?, ?, ?, ?)').run(now, req.user.name, action, patientId);
      return true;
    }
  }

  return false;
}

module.exports = { login, logout, requireLogin, requireRole, canSeePatient, doctorPatientIds };
