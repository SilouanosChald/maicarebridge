




const express = require('express');
const database = require('../db');
const auth = require('../auth');
const codes = require('../codes');

const db = database.db;
const router = express.Router();



function getPeriod(query) {
  const today = new Date().toISOString().slice(0, 10);
  let from = query.from;
  let to = query.to;
  if (!from) {
    from = today.slice(0, 4) + '-01-01';
  }
  if (!to) {
    to = today;
  }
  return { from: from, to: to };
}


function count(object, key) {
  if (!object[key]) {
    object[key] = 0;
  }
  object[key] = object[key] + 1;
}


function ageAt(birthDate, date) {
  if (!birthDate) {
    return null;
  }
  const birth = new Date(birthDate);
  const then = new Date(date);
  let age = then.getFullYear() - birth.getFullYear();
  
  if (then.getMonth() < birth.getMonth() || (then.getMonth() === birth.getMonth() && then.getDate() < birth.getDate())) {
    age = age - 1;
  }
  return age;
}

function ageGroup(age) {
  if (age === null) {
    return 'Άγνωστη';
  }
  if (age < 18) {
    return '0–17';
  }
  if (age < 40) {
    return '18–39';
  }
  if (age < 65) {
    return '40–64';
  }
  return '65+';
}



router.get('/reports/doctors', auth.requireLogin, auth.requireRole('clinic', 'admin'), function (req, res) {
  const period = getPeriod(req.query);
  const rows = [];

  for (const doctor of database.getDoctors()) {
    const list = db.prepare('SELECT * FROM appointments WHERE doctor_id = ? AND starts_at >= ? AND starts_at <= ?')
      .all(doctor.id, period.from, period.to + 'T23:59:59.999Z');

    const byStatus = {};
    const patients = [];
    for (const a of list) {
      count(byStatus, a.status);
      if (!patients.includes(a.patient_id)) {
        patients.push(a.patient_id);
      }
    }

    rows.push({
      doctorId: doctor.id,
      name: doctor.name,
      specialty: doctor.specialty,
      total: list.length,
      done: byStatus.done || 0,
      booked: (byStatus.booked || 0) + (byStatus.live || 0),
      cancelled: byStatus.cancelled || 0,
      patients: patients.length,
    });
  }

  res.json({ from: period.from, to: period.to, doctors: rows });
});



router.get('/reports/doctors/:id', auth.requireLogin, auth.requireRole('clinic', 'admin'), function (req, res) {
  const doctor = database.getDoctor(req.params.id);
  if (!doctor) {
    return res.status(404).json({ error: 'Ο γιατρός δεν βρέθηκε' });
  }
  const period = getPeriod(req.query);

  const sql = `SELECT appointments.*, patients.name AS patient_name FROM appointments
    JOIN patients ON patients.id = appointments.patient_id
    WHERE doctor_id = ? AND starts_at >= ? AND starts_at <= ?
    ORDER BY starts_at`;
  const list = db.prepare(sql).all(doctor.id, period.from, period.to + 'T23:59:59.999Z');

  const byStatus = {};
  const byMonth = {};
  const patients = [];
  let urgent = 0;
  const appointments = [];

  for (const a of list) {
    count(byStatus, a.status);
    count(byMonth, a.starts_at.slice(0, 7)); 
    if (!patients.includes(a.patient_id)) {
      patients.push(a.patient_id);
    }
    let isUrgent = false;
    if (a.summary && JSON.parse(a.summary).urgent) {
      isUrgent = true;
      urgent++;
    }
    appointments.push({
      startsAt: a.starts_at,
      patientName: a.patient_name,
      type: a.type,
      status: a.status,
      reason: a.reason,
      urgent: isUrgent,
    });
  }

  res.json({
    doctor: { id: doctor.id, name: doctor.name, specialty: doctor.specialty },
    from: period.from,
    to: period.to,
    total: list.length,
    patients: patients.length,
    urgent: urgent,
    byStatus: byStatus,
    byMonth: byMonth,
    appointments: appointments,
  });
});



router.get('/reports/chapters', auth.requireLogin, auth.requireRole('clinic', 'admin'), function (req, res) {
  res.json(codes.CHAPTERS);
});





router.get('/reports/diagnoses', auth.requireLogin, auth.requireRole('clinic', 'admin'), function (req, res) {
  const period = getPeriod(req.query);
  let group = 'chapter';
  if (req.query.group === 'code') {
    group = 'code';
  }
  const codeStart = String(req.query.code || '').trim().toUpperCase();

  const sql = `SELECT records.*, patients.sex, patients.birth_date FROM records
    JOIN patients ON patients.id = records.patient_id
    WHERE records.type = 'diagnosis' AND records.date >= ? AND records.date <= ?`;
  const list = db.prepare(sql).all(period.from, period.to);

  const groups = {};   
  let uncoded = 0;     
  let total = 0;
  const allPatients = [];

  for (const r of list) {
    if (!r.code) {
      uncoded++;
      continue;
    }
    const chapter = codes.chapterOf(r.code, r.code_system);

    
    if (req.query.only === 'accidents' && !codes.isAccident(r.code, r.code_system)) {
      continue;
    }
    if (req.query.chapter && (!chapter || chapter.id !== req.query.chapter)) {
      continue;
    }
    if (codeStart && !r.code.toUpperCase().startsWith(codeStart)) {
      continue;
    }

    
    let key;
    let title;
    if (group === 'code') {
      key = r.code;
      title = r.title;
      
      let version = '10';
      if (r.code_system === 'ICD-9-CM') {
        version = '9';
      }
      const official = db.prepare('SELECT title FROM icd_codes WHERE code = ? AND version = ?').get(r.code, version);
      if (official) {
        title = official.title;
      }
    } else if (chapter) {
      key = chapter.id;
      title = chapter.title;
    } else {
      key = '?';
      title = 'Άγνωστο κεφάλαιο';
    }

    if (!groups[key]) {
      groups[key] = { key: key, title: title, diagnoses: 0, patientIds: [], men: 0, women: 0, ages: {} };
    }
    const g = groups[key];
    g.diagnoses++;
    total++;
    
    if (!g.patientIds.includes(r.patient_id)) {
      g.patientIds.push(r.patient_id);
      if (r.sex === 'Άνδρας') {
        g.men++;
      }
      if (r.sex === 'Γυναίκα') {
        g.women++;
      }
      count(g.ages, ageGroup(ageAt(r.birth_date, r.date)));
    }
    if (!allPatients.includes(r.patient_id)) {
      allPatients.push(r.patient_id);
    }
  }

  
  const rows = [];
  for (const key in groups) {
    const g = groups[key];
    rows.push({ key: g.key, title: g.title, diagnoses: g.diagnoses, patients: g.patientIds.length, men: g.men, women: g.women, ages: g.ages });
  }
  rows.sort(function (a, b) {
    if (a.patients !== b.patients) {
      return b.patients - a.patients;   
    }
    return a.key.localeCompare(b.key);  
  });

  res.json({ from: period.from, to: period.to, group: group, total: total, patients: allPatients.length, uncoded: uncoded, rows: rows });
});



router.get('/reports/system', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const now = Date.now();
  const days7 = new Date(now - 7 * 86400000).toISOString();
  const days30 = new Date(now - 30 * 86400000).toISOString();

  
  const users = {};
  let loggedIn7 = 0;
  let loggedIn30 = 0;
  let never = 0;
  let inactive = 0;
  for (const u of db.prepare('SELECT role, active, last_login FROM users').all()) {
    count(users, u.role);
    if (u.active === 0) {
      inactive++;
    }
    if (!u.last_login) {
      never++;
    }
    if (u.last_login && u.last_login >= days7) {
      loggedIn7++;
    }
    if (u.last_login && u.last_login >= days30) {
      loggedIn30++;
    }
  }

  
  const appointments = {};
  const byMonth = {};
  for (const a of db.prepare('SELECT status, starts_at FROM appointments').all()) {
    count(appointments, a.status);
    count(byMonth, a.starts_at.slice(0, 7));
  }

  
  const records = {};
  const sources = {};
  for (const r of db.prepare('SELECT type, source FROM records').all()) {
    count(records, r.type);
    count(sources, r.source || 'Εφαρμογή');
  }

  
  const auditUsers = db.prepare('SELECT user_name AS name, COUNT(*) AS n FROM audit_log WHERE at >= ? GROUP BY user_name ORDER BY n DESC LIMIT 10').all(days30);
  const auditTotal = db.prepare('SELECT COUNT(*) AS n FROM audit_log WHERE at >= ?').get(days30).n;

  res.json({
    users: users,
    inactive: inactive,
    loggedIn7: loggedIn7,
    loggedIn30: loggedIn30,
    neverLoggedIn: never,
    appointments: appointments,
    appointmentsByMonth: byMonth,
    records: records,
    sources: sources,
    auditTotal: auditTotal,
    auditUsers: auditUsers,
  });
});


router.get('/reports/audit', auth.requireLogin, auth.requireRole('admin'), function (req, res) {
  const period = getPeriod(req.query);
  const rows = db.prepare('SELECT at, user_name, action, patient_id FROM audit_log WHERE at >= ? AND at <= ? ORDER BY id DESC')
    .all(period.from, period.to + 'T23:59:59.999Z');
  res.json({ from: period.from, to: period.to, rows: rows });
});

module.exports = router;
