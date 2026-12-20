

const sqlite = require('node:sqlite');
const codes = require('./codes');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');


const dataDir = path.join(__dirname, '..', 'data');
const imagesDir = path.join(dataDir, 'images');


let dbFile = path.join(dataDir, 'maicarebridge.db');
if (process.env.DB_FILE) {
  dbFile = process.env.DB_FILE;
}

fs.mkdirSync(imagesDir, { recursive: true });
const db = new sqlite.DatabaseSync(dbFile);


const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);



function addColumnIfMissing(table, column, type) {
  const columns = db.prepare('PRAGMA table_info(' + table + ')').all();
  for (const c of columns) {
    if (c.name === column) {
      return;
    }
  }
  db.exec('ALTER TABLE ' + table + ' ADD COLUMN ' + column + ' ' + type);
}
addColumnIfMissing('users', 'email', 'TEXT');
addColumnIfMissing('users', 'active', 'INTEGER DEFAULT 1');
addColumnIfMissing('users', 'last_login', 'TEXT');
addColumnIfMissing('records', 'code', 'TEXT');
addColumnIfMissing('records', 'code_system', 'TEXT');
addColumnIfMissing('records', 'source', 'TEXT');

db.exec("UPDATE users SET email = REPLACE(username, 'dr.', '') || '@maicarebridge.cy' WHERE email IS NULL");





function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return salt + ':' + hash;
}

function checkPassword(password, stored) {
  const parts = String(stored).split(':');
  const salt = parts[0];
  const hash = parts[1];
  const check = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return check === hash;
}





function listToJson(list) {
  if (!list) {
    return '[]';
  }
  return JSON.stringify(list);
}

function seed() {
  const data = require('./seed.json');

  for (const p of data.patients) {
    const sql = 'INSERT INTO patients (id, name, birth_date, sex, blood_type, phone, email, address, emergency_contact, history, allergies, medications) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
    db.prepare(sql).run(p.id, p.name, p.birthDate, p.sex, p.bloodType, p.phone, p.email, p.address, p.emergencyContact,
      listToJson(p.history), listToJson(p.allergies), listToJson(p.medications));
  }

  for (const d of data.doctors) {
    let online = 0;
    if (d.online) {
      online = 1;
    }
    let onCall = 0;
    if (d.onCall) {
      onCall = 1;
    }
    const sql = 'INSERT INTO doctors (id, name, specialty, online, on_call, hours, email, phone, office) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
    db.prepare(sql).run(d.id, d.name, d.specialty, online, onCall, JSON.stringify(d.hours), d.email, d.phone, d.office);
  }

  for (const u of data.users) {
    let patientId = null;
    if (u.patientId) {
      patientId = u.patientId;
    }
    let doctorId = null;
    if (u.doctorId) {
      doctorId = u.doctorId;
    }
    const sql = 'INSERT INTO users (id, username, password, role, name, patient_id, doctor_id, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
    db.prepare(sql).run(u.id, u.username, hashPassword(u.password), u.role, u.name, patientId, doctorId, u.email);
  }

  for (const r of data.records) {
    addRecord(r);
  }

  
  for (const a of data.appointments) {
    const startsAt = new Date(Date.now() + a.hoursFromNow * 3600000).toISOString();
    let summary = null;
    if (a.summary) {
      summary = JSON.stringify(a.summary);
    }
    const sql = 'INSERT INTO appointments (id, patient_id, doctor_id, type, starts_at, status, specialty, reason, summary) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
    db.prepare(sql).run(a.id, a.patientId, a.doctorId, a.type, startsAt, a.status, a.specialty, a.reason, summary);
  }

  console.log('Η βάση δημιουργήθηκε με δεδομένα επίδειξης.');
}



function addRecord(r) {
  let labValues = null;
  if (r.values) {
    
    for (const v of r.values) {
      if (!v.code) {
        const loinc = codes.loincFor(v.name, r.category);
        if (loinc) {
          v.code = loinc;
        }
      }
    }
    labValues = JSON.stringify(r.values);
  }
  const sql = 'INSERT OR REPLACE INTO records (id, patient_id, type, category, title, date, author, status, text, lab_values, modality, body_part, impression, code, code_system, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  db.prepare(sql).run(r.id, r.patientId, r.type, r.category || null, r.title, r.date, r.author || null, r.status || null,
    r.text || null, labValues, r.modality || null, r.bodyPart || null, r.impression || null,
    r.code || null, r.codeSystem || null, r.source || null);
}




function toPatient(row) {
  if (!row) {
    return null;
  }
  const patient = {
    id: row.id,
    name: row.name,
    birthDate: row.birth_date,
    sex: row.sex,
    bloodType: row.blood_type,
    phone: row.phone,
    email: row.email,
    address: row.address,
    emergencyContact: row.emergency_contact,
    source: row.source,
    history: JSON.parse(row.history || '[]'),
    allergies: JSON.parse(row.allergies || '[]'),
    medications: JSON.parse(row.medications || '[]'),
  };
  return patient;
}

function toDoctor(row) {
  if (!row) {
    return null;
  }
  const doctor = {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    online: row.online === 1,
    onCall: row.on_call === 1,
    hours: JSON.parse(row.hours || '{}'),
    email: row.email,
    phone: row.phone,
    office: row.office,
  };
  return doctor;
}

function toRecord(row) {
  const images = db.prepare('SELECT id, credit FROM images WHERE record_id = ?').all(row.id);

  let values = null;
  if (row.lab_values) {
    values = JSON.parse(row.lab_values);
  }

  const record = {
    id: row.id,
    patientId: row.patient_id,
    type: row.type,
    category: row.category,
    title: row.title,
    date: row.date,
    author: row.author,
    status: row.status,
    text: row.text,
    values: values,
    modality: row.modality,
    bodyPart: row.body_part,
    impression: row.impression,
    code: row.code,
    codeSystem: row.code_system,
    source: row.source,
    images: images,
  };
  return record;
}




function getPatient(id) {
  const row = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
  return toPatient(row);
}


function getRecords(patientId) {
  const rows = db.prepare('SELECT * FROM records WHERE patient_id = ? ORDER BY date DESC').all(patientId);
  const records = [];
  for (const row of rows) {
    records.push(toRecord(row));
  }
  return records;
}

function getDoctors() {
  const rows = db.prepare('SELECT * FROM doctors ORDER BY name').all();
  const doctors = [];
  for (const row of rows) {
    doctors.push(toDoctor(row));
  }
  return doctors;
}

function getDoctor(id) {
  const row = db.prepare('SELECT * FROM doctors WHERE id = ?').get(id);
  return toDoctor(row);
}



const count = db.prepare('SELECT COUNT(*) AS n FROM users').get();
if (count.n === 0) {
  seed();
}

module.exports = {
  db,
  imagesDir,
  hashPassword,
  checkPassword,
  addRecord,
  toRecord,
  getPatient,
  getRecords,
  getDoctors,
  getDoctor,
};
