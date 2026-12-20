
const express = require('express');
const database = require('../db');
const auth = require('../auth');
const assistant = require('../assistant');
const symptoms = require('../symptoms');

const router = express.Router();



router.post('/assistant', auth.requireLogin, auth.requireRole('patient', 'doctor'), async function (req, res) {
  let patientId = req.user.patientId;

  if (req.user.role === 'doctor') {
    patientId = req.body.patientId || null;
    if (patientId && !auth.canSeePatient(req, patientId)) {
      return res.status(403).json({ error: 'Δεν έχετε πρόσβαση σε αυτόν τον ασθενή' });
    }
  }

  let patient = null;
  let records = [];
  if (patientId) {
    patient = database.getPatient(patientId);
    records = database.getRecords(patientId);
  }

  const question = req.body.question || '';
  const reply = await assistant.answer(question, patient, records, req.body.recordId);
  res.json(reply);
});


router.get('/symptoms/questions', auth.requireLogin, function (req, res) {
  let patient = null;
  if (req.user.patientId) {
    patient = database.getPatient(req.user.patientId);
  }
  res.json(symptoms.questionsFor(patient));
});


router.post('/symptoms/summary', auth.requireLogin, auth.requireRole('patient'), function (req, res) {
  if (!req.body.complaint) {
    return res.status(400).json({ error: 'Γράψτε τι νιώθετε' });
  }
  const answers = req.body.answers || {};
  const patient = database.getPatient(req.user.patientId);
  res.json(symptoms.makeSummary(req.body.complaint, answers, patient));
});

module.exports = router;
