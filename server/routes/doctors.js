


const express = require('express');
const database = require('../db');
const auth = require('../auth');

const db = database.db;
const router = express.Router();


function freeTimes(ranges, after) {
  const list = [];
  for (const range of ranges) {
    const start = range[0];
    const end = range[1];
    for (let t = start; t + 30 <= end; t += 30) {
      if (t > after) {
        list.push(t);
      }
    }
  }
  return list.slice(0, 6);
}


function availability(doctor) {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const today = doctor.hours[now.getDay()] || [];
  const tomorrow = doctor.hours[(now.getDay() + 1) % 7] || [];

  
  
  let availableNow = false;
  if (doctor.online) {
    for (const range of today) {
      if (minutes >= range[0] && (minutes < range[1] - 10 || range[1] === 1440)) {
        availableNow = true;
      }
    }
  }

  return {
    now: availableNow,
    today: freeTimes(today, minutes + 15),
    tomorrow: freeTimes(tomorrow, -1),
  };
}


function withAvailability(doctor) {
  const result = {};
  for (const key in doctor) {
    result[key] = doctor[key];
  }
  result.availability = availability(doctor);
  return result;
}


router.get('/doctors', auth.requireLogin, function (req, res) {
  const doctors = database.getDoctors();
  const result = [];
  for (const d of doctors) {
    if (req.query.specialty && d.specialty !== req.query.specialty) {
      continue;
    }
    result.push(withAvailability(d));
  }
  res.json(result);
});



router.get('/doctors/:id/slots', auth.requireLogin, function (req, res) {
  const doctor = database.getDoctor(req.params.id);
  if (!doctor) {
    return res.status(404).json({ error: 'Ο γιατρός δεν βρέθηκε' });
  }

  const parts = String(req.query.date || '').split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) {
    return res.status(400).json({ error: 'Λάθος ημερομηνία' });
  }

  
  const rows = db.prepare("SELECT starts_at FROM appointments WHERE doctor_id = ? AND status IN ('booked', 'live')").all(doctor.id);
  const taken = [];
  for (const row of rows) {
    taken.push(row.starts_at);
  }

  const weekday = new Date(year, month - 1, day).getDay();
  const ranges = doctor.hours[weekday] || [];
  const slots = [];
  for (const range of ranges) {
    for (let t = range[0]; t + 30 <= range[1]; t += 30) {
      const time = new Date(year, month - 1, day, Math.floor(t / 60), t % 60);
      
      if (time.getTime() < Date.now() + 15 * 60000) {
        continue;
      }
      
      if (taken.includes(time.toISOString())) {
        continue;
      }
      slots.push({ minutes: t, iso: time.toISOString() });
    }
  }
  res.json(slots);
});

router.get('/doctors/me', auth.requireLogin, auth.requireRole('doctor'), function (req, res) {
  const doctor = database.getDoctor(req.user.doctorId);
  res.json(withAvailability(doctor));
});


router.patch('/doctors/me', auth.requireLogin, auth.requireRole('doctor'), function (req, res) {
  let online = 0;
  if (req.body.online) {
    online = 1;
  }
  db.prepare('UPDATE doctors SET online = ? WHERE id = ?').run(online, req.user.doctorId);
  res.json(database.getDoctor(req.user.doctorId));
});


router.put('/doctors/me/hours', auth.requireLogin, auth.requireRole('doctor'), function (req, res) {
  const hours = req.body.hours || {};

  
  for (const day in hours) {
    for (const range of hours[day]) {
      if (!(range[1] > range[0])) {
        return res.status(400).json({ error: 'Η ώρα λήξης πρέπει να είναι μετά την ώρα έναρξης' });
      }
    }
  }

  db.prepare('UPDATE doctors SET hours = ? WHERE id = ?').run(JSON.stringify(hours), req.user.doctorId);
  res.json(database.getDoctor(req.user.doctorId));
});

module.exports = { router, availability };
