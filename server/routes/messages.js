


const express = require('express');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();


function contactIds(user) {
  if (user.role === 'doctor') {
    return auth.doctorPatientIds(user.doctorId);
  }
  const rows = db.prepare('SELECT DISTINCT doctor_id FROM appointments WHERE patient_id = ?').all(user.patientId);
  const ids = [];
  for (const row of rows) {
    ids.push(row.doctor_id);
  }
  return ids;
}


function pair(user, otherId) {
  if (user.role === 'doctor') {
    return { patientId: otherId, doctorId: user.doctorId };
  }
  return { patientId: user.patientId, doctorId: otherId };
}


router.get('/messages', auth.requireLogin, auth.requireRole('patient', 'doctor'), function (req, res) {
  const contacts = [];

  for (const id of contactIds(req.user)) {
    const p = pair(req.user, id);
    const last = db.prepare('SELECT text, sent_at FROM direct_messages WHERE patient_id = ? AND doctor_id = ? ORDER BY id DESC LIMIT 1').get(p.patientId, p.doctorId);
    const unread = db.prepare('SELECT COUNT(*) AS n FROM direct_messages WHERE patient_id = ? AND doctor_id = ? AND sender != ? AND is_read = 0')
      .get(p.patientId, p.doctorId, req.user.role);

    let name;
    if (req.user.role === 'doctor') {
      name = database.getPatient(id).name;
    } else {
      name = 'Dr. ' + database.getDoctor(id).name;
    }

    let lastText = '';
    let lastAt = '';
    if (last) {
      lastText = last.text;
      lastAt = last.sent_at;
    }

    contacts.push({ id: id, name: name, lastText: lastText, lastAt: lastAt, unread: unread.n });
  }

  
  contacts.sort(function (a, b) {
    return (b.lastAt || '').localeCompare(a.lastAt || '');
  });
  res.json(contacts);
});


router.get('/messages/:otherId', auth.requireLogin, auth.requireRole('patient', 'doctor'), function (req, res) {
  const otherId = req.params.otherId;
  if (!contactIds(req.user).includes(otherId)) {
    return res.status(403).json({ error: 'Δεν μπορείτε να στείλετε μήνυμα σε αυτόν τον χρήστη' });
  }
  const p = pair(req.user, otherId);

  
  db.prepare('UPDATE direct_messages SET is_read = 1 WHERE patient_id = ? AND doctor_id = ? AND sender != ?').run(p.patientId, p.doctorId, req.user.role);

  const messages = db.prepare('SELECT sender, text, sent_at AS sentAt FROM direct_messages WHERE patient_id = ? AND doctor_id = ? ORDER BY id').all(p.patientId, p.doctorId);
  res.json(messages);
});


router.post('/messages/:otherId', auth.requireLogin, auth.requireRole('patient', 'doctor'), function (req, res) {
  const otherId = req.params.otherId;
  if (!contactIds(req.user).includes(otherId)) {
    return res.status(403).json({ error: 'Δεν μπορείτε να στείλετε μήνυμα σε αυτόν τον χρήστη' });
  }

  const text = String(req.body.text || '').trim();
  if (!text) {
    return res.status(400).json({ error: 'Κενό μήνυμα' });
  }

  const p = pair(req.user, otherId);
  db.prepare('INSERT INTO direct_messages (patient_id, doctor_id, sender, text, sent_at) VALUES (?, ?, ?, ?, ?)')
    .run(p.patientId, p.doctorId, req.user.role, text.slice(0, 2000), new Date().toISOString());
  res.json({ ok: true });
});

module.exports = router;
