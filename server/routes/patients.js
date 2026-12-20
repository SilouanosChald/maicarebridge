
const express = require('express');
const path = require('path');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();



router.get('/patients', auth.requireLogin, auth.requireRole('doctor'), function (req, res) {
  let search = '';
  if (req.query.search) {
    search = req.query.search.toLowerCase();
  }

  const patients = [];
  const ids = auth.doctorPatientIds(req.user.doctorId);
  for (const id of ids) {
    const p = database.getPatient(id);
    const phone = p.phone || '';
    if (p.name.toLowerCase().includes(search) || phone.includes(search)) {
      patients.push(p);
    }
  }

  
  patients.sort(function (a, b) {
    return a.name.localeCompare(b.name);
  });
  res.json(patients);
});

router.get('/patients/:id', auth.requireLogin, function (req, res) {
  if (!auth.canSeePatient(req, req.params.id)) {
    return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
  }
  const patient = database.getPatient(req.params.id);
  if (!patient) {
    return res.status(404).json({ error: 'Δεν βρέθηκε' });
  }
  res.json(patient);
});

router.get('/patients/:id/records', auth.requireLogin, function (req, res) {
  if (!auth.canSeePatient(req, req.params.id)) {
    return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
  }
  res.json(database.getRecords(req.params.id));
});


router.get('/records/:id', auth.requireLogin, function (req, res) {
  const row = db.prepare('SELECT * FROM records WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Δεν βρέθηκε' });
  }
  if (!auth.canSeePatient(req, row.patient_id)) {
    return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
  }
  res.json(database.toRecord(row));
});


router.get('/images/:id', auth.requireLogin, function (req, res) {
  const sql = 'SELECT images.*, records.patient_id FROM images JOIN records ON records.id = images.record_id WHERE images.id = ?';
  const image = db.prepare(sql).get(req.params.id);
  if (!image) {
    return res.status(404).json({ error: 'Δεν βρέθηκε' });
  }
  if (!auth.canSeePatient(req, image.patient_id)) {
    return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
  }
  
  res.sendFile(path.join(database.imagesDir, path.basename(image.file)));
});

module.exports = router;
