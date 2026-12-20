
const express = require('express');
const crypto = require('crypto');
const database = require('../db');
const auth = require('../auth');
const doctors = require('./doctors');

const db = database.db;
const router = express.Router();


function toAppointment(row) {
  const doctor = database.getDoctor(row.doctor_id);
  const patient = database.getPatient(row.patient_id);

  let summary = null;
  if (row.summary) {
    summary = JSON.parse(row.summary);
  }
  let doctorName = '';
  if (doctor) {
    doctorName = doctor.name;
  }
  let patientName = '';
  if (patient) {
    patientName = patient.name;
  }

  return {
    id: row.id,
    patientId: row.patient_id,
    doctorId: row.doctor_id,
    type: row.type,
    startsAt: row.starts_at,
    status: row.status,
    specialty: row.specialty,
    reason: row.reason,
    summary: summary,
    doctorName: doctorName,
    patientName: patientName,
  };
}



function loadAppointment(req, res) {
  const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  if (!row) {
    res.status(404).json({ error: 'Δεν βρέθηκε' });
    return null;
  }
  if (row.patient_id !== req.user.patientId && row.doctor_id !== req.user.doctorId) {
    res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
    return null;
  }
  return row;
}


router.get('/appointments', auth.requireLogin, function (req, res) {
  let rows;
  if (req.user.role === 'doctor') {
    rows = db.prepare('SELECT * FROM appointments WHERE doctor_id = ? ORDER BY starts_at').all(req.user.doctorId);
  } else {
    rows = db.prepare('SELECT * FROM appointments WHERE patient_id = ? ORDER BY starts_at').all(req.user.patientId);
  }

  const list = [];
  for (const row of rows) {
    list.push(toAppointment(row));
  }
  res.json(list);
});


router.post('/appointments', auth.requireLogin, auth.requireRole('patient'), function (req, res) {
  const doctorId = req.body.doctorId;
  const when = req.body.when;
  const summary = req.body.summary;

  const doctor = database.getDoctor(doctorId);
  if (!doctor) {
    return res.status(404).json({ error: 'Ο γιατρός δεν βρέθηκε' });
  }
  if (when === 'now' && !doctors.availability(doctor).now) {
    return res.status(409).json({ error: 'Ο γιατρός δεν είναι διαθέσιμος τώρα' });
  }

  const id = 'a' + crypto.randomBytes(4).toString('hex');
  let startsAt;
  let status;
  if (when === 'now') {
    startsAt = new Date().toISOString();
    status = 'live';
  } else {
    startsAt = new Date(when).toISOString();
    status = 'booked';

    
    const taken = db.prepare("SELECT id FROM appointments WHERE doctor_id = ? AND starts_at = ? AND status IN ('booked', 'live')").get(doctor.id, startsAt);
    if (taken) {
      return res.status(409).json({ error: 'Η ώρα αυτή μόλις κλείστηκε από άλλον. Διαλέξτε άλλη.' });
    }
  }

  let reason = 'Ιατρική συμβουλή';
  let summaryJson = null;
  if (summary) {
    reason = summary.complaint;
    summaryJson = JSON.stringify(summary);
  }

  const sql = 'INSERT INTO appointments (id, patient_id, doctor_id, type, starts_at, status, specialty, reason, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
  db.prepare(sql).run(id, req.user.patientId, doctor.id, 'chat', startsAt, status, doctor.specialty, reason, summaryJson);

  const row = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
  res.json(toAppointment(row));
});


router.get('/appointments/:id', auth.requireLogin, function (req, res) {
  const row = loadAppointment(req, res);
  if (!row) {
    return;
  }
  const appointment = toAppointment(row);
  appointment.messages = db.prepare('SELECT sender, text, sent_at AS sentAt FROM messages WHERE appointment_id = ? ORDER BY id').all(row.id);
  res.json(appointment);
});


router.post('/appointments/:id/messages', auth.requireLogin, function (req, res) {
  const row = loadAppointment(req, res);
  if (!row) {
    return;
  }
  if (!req.body.text) {
    return res.status(400).json({ error: 'Κενό μήνυμα' });
  }
  const text = String(req.body.text).slice(0, 2000); 
  db.prepare('INSERT INTO messages (appointment_id, sender, text, sent_at) VALUES (?, ?, ?, ?)').run(row.id, req.user.role, text, new Date().toISOString());
  res.json({ ok: true });
});


router.post('/appointments/:id/status', auth.requireLogin, function (req, res) {
  const row = loadAppointment(req, res);
  if (!row) {
    return;
  }
  const status = req.body.status;
  if (status !== 'live' && status !== 'done' && status !== 'cancelled') {
    return res.status(400).json({ error: 'Λάθος κατάσταση' });
  }
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, row.id);
  res.json({ ok: true });
});


router.post('/appointments/:id/note', auth.requireLogin, auth.requireRole('doctor'), function (req, res) {
  const row = loadAppointment(req, res);
  if (!row) {
    return;
  }
  database.addRecord({
    id: 'n' + crypto.randomBytes(4).toString('hex'),
    patientId: row.patient_id,
    type: 'visit',
    title: 'Τηλεσυμβουλευτική: ' + row.reason,
    date: new Date().toISOString().slice(0, 10),
    author: row.doctor_id,
    text: req.body.text,
  });
  res.json({ ok: true });
});

module.exports = { router, toAppointment };
