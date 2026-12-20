
const express = require('express');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();


function checkEmail(email) {
  if (!email) {
    return true;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.get('/profile', auth.requireLogin, function (req, res) {
  if (req.user.role === 'patient') {
    return res.json(database.getPatient(req.user.patientId));
  }
  if (req.user.role === 'doctor') {
    return res.json(database.getDoctor(req.user.doctorId));
  }
  res.json({ name: req.user.name });
});

router.put('/profile', auth.requireLogin, auth.requireRole('patient', 'doctor'), function (req, res) {
  
  const email = req.body.email || null;
  const phone = req.body.phone || null;
  const address = req.body.address || null;
  const emergencyContact = req.body.emergencyContact || null;
  const office = req.body.office || null;

  if (!checkEmail(req.body.email)) {
    return res.status(400).json({ error: 'Το email δεν είναι σωστό' });
  }

  if (req.user.role === 'patient') {
    db.prepare('UPDATE patients SET email = ?, phone = ?, address = ?, emergency_contact = ? WHERE id = ?')
      .run(email, phone, address, emergencyContact, req.user.patientId);
    return res.json(database.getPatient(req.user.patientId));
  }

  db.prepare('UPDATE doctors SET email = ?, phone = ?, office = ? WHERE id = ?').run(email, phone, office, req.user.doctorId);
  res.json(database.getDoctor(req.user.doctorId));
});

router.put('/profile/password', auth.requireLogin, function (req, res) {
  const currentPassword = req.body.currentPassword;
  const newPassword = req.body.newPassword;

  const row = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
  if (!database.checkPassword(currentPassword, row.password)) {
    return res.status(400).json({ error: 'Ο τρέχων κωδικός είναι λάθος' });
  }
  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'Ο νέος κωδικός θέλει τουλάχιστον 8 χαρακτήρες' });
  }

  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(database.hashPassword(newPassword), req.user.id);
  res.json({ ok: true });
});

module.exports = router;
