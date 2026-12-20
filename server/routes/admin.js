

const express = require('express');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();

router.get('/admin', auth.requireLogin, auth.requireRole('clinic', 'admin'), function (req, res) {
  const sql = `SELECT appointments.id, starts_at AS startsAt, status, type, doctors.name AS doctorName
    FROM appointments JOIN doctors ON doctors.id = appointments.doctor_id
    ORDER BY starts_at DESC`;

  const result = {
    doctors: database.getDoctors(),
    appointments: db.prepare(sql).all(),
  };

  if (req.user.role === 'admin') {
    result.users = db.prepare('SELECT username, name, role FROM users ORDER BY role').all();
    result.audit = db.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 200').all();
  }

  res.json(result);
});

module.exports = router;
