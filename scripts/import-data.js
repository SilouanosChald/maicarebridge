



const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const database = require('../server/db');
const codes = require('../server/codes');

const db = database.db;



const MIMIC_MIRRORS = [];
if (process.env.MIMIC_URL) {
  MIMIC_MIRRORS.push(process.env.MIMIC_URL);
}
MIMIC_MIRRORS.push('https://physionet.org/files/mimic-iv-demo/2.2');
MIMIC_MIRRORS.push('https://physionet-open.s3.amazonaws.com/mimic-iv-demo/2.2');

let HF_URL = 'https://datasets-server.huggingface.co';
if (process.env.HF_URL) {
  HF_URL = process.env.HF_URL;
}


const HOW_MANY = Number(process.env.IMPORT_COUNT || 10);


const MEN = ['Κώστας', 'Νίκος', 'Πέτρος', 'Σάββας', 'Λοΐζος', 'Γιάννης'];
const WOMEN = ['Μαρίνα', 'Στέλλα', 'Άννα', 'Χαρά', 'Ελένη', 'Σοφία'];
const LAST_NAMES = ['Αθανασίου', 'Κυριάκου', 'Ευαγγέλου', 'Ιωάννου', 'Παύλου', 'Σωτηρίου', 'Ματθαίου', 'Νεοφύτου'];


const LAB_NAMES = {
  'Hemoglobin': 'Αιμοσφαιρίνη',
  'Hematocrit': 'Αιματοκρίτης',
  'White Blood Cells': 'Λευκά αιμοσφαίρια',
  'Platelet Count': 'Αιμοπετάλια',
  'Glucose': 'Γλυκόζη',
  'Creatinine': 'Κρεατινίνη',
  'Urea Nitrogen': 'Ουρία',
  'Sodium': 'Νάτριο',
  'Potassium': 'Κάλιο',
  'Chloride': 'Χλώριο',
};


function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}



function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false; 

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'; 
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') {
      field += c;
    }
  }
  if (row.length > 0 || field) {
    row.push(field);
    rows.push(row);
  }

  
  const header = rows.shift();
  const result = [];
  for (const r of rows) {
    if (r.length <= 1) {
      continue; 
    }
    const item = {};
    for (let i = 0; i < header.length; i++) {
      item[header[i]] = r[i] || '';
    }
    result.push(item);
  }
  return result;
}



async function downloadCsv(file) {
  let lastError;
  for (const base of MIMIC_MIRRORS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(base + '/hosp/' + file);
        if (res.ok) {
          const buffer = Buffer.from(await res.arrayBuffer());
          const text = zlib.gunzipSync(buffer).toString('utf8');
          return parseCsv(text);
        }
        lastError = new Error('MIMIC: σφάλμα ' + res.status);
      } catch (err) {
        lastError = new Error('MIMIC: ' + err.message);
      }
      await wait(2000);
    }
  }
  throw new Error(lastError.message + ' (δοκιμάστηκαν PhysioNet και AWS· αν είστε σε δίκτυο σχολής, δοκιμάστε άλλο δίκτυο ή hotspot)');
}


async function getJson(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      return res.json();
    }
    if (attempt === 3 || res.status < 500) {
      throw new Error('Hugging Face: σφάλμα ' + res.status);
    }
    await wait(3000);
  }
}


function hfParams(dataset, extra) {
  const params = new URLSearchParams();
  params.set('dataset', dataset);
  params.set('config', 'default');
  params.set('split', 'train');
  for (const key in extra) {
    params.set(key, extra[key]);
  }
  return params.toString();
}



const searchCache = {}; 
async function searchImages(dataset, query) {
  const key = dataset + '|' + query;
  if (searchCache[key]) {
    return searchCache[key];
  }

  const res = await fetch(HF_URL + '/search?' + hfParams(dataset, { query: query, offset: '0', length: '50' }));
  if (res.ok) {
    const data = await res.json();
    searchCache[key] = data.rows || [];
    return searchCache[key];
  }

  
  const words = query.toLowerCase().split(' ');
  const found = [];
  for (let offset = 0; offset < 400 && found.length < 10; offset += 20) {
    const page = await getJson(HF_URL + '/rows?' + hfParams(dataset, { offset: String(offset), length: '20' }));
    const rows = page.rows || [];
    if (rows.length === 0) {
      break;
    }
    for (const r of rows) {
      const text = ((r.row.report || '') + ' ' + (r.row.caption || '')).toLowerCase();
      let all = true;
      for (const w of words) {
        if (!text.includes(w)) {
          all = false;
        }
      }
      if (all) {
        found.push(r);
      }
    }
  }
  searchCache[key] = found;
  return found;
}

async function downloadImage(url, file) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('εικόνα: σφάλμα ' + res.status);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(database.imagesDir, file), buffer);
}




const WOMAN_WORDS = ['female', 'woman', 'women', 'girl', 'lady', 'mrs', 'breast', 'breasts', 'mammogram', 'mammography', 'mastectomy',
  'uterus', 'uterine', 'ovary', 'ovarian', 'ovaries', 'pregnant', 'pregnancy', 'cervix', 'cervical cancer', 'vaginal', 'endometrial'];
const MAN_WORDS = ['male', 'man', 'men', 'boy', 'gentleman', 'mr', 'prostate', 'prostatic', 'testis', 'testes', 'testicular', 'scrotum', 'scrotal'];

function fitsSex(text, gender) {
  
  
  const words = String(text || '').toLowerCase().split(/[^a-z]+/);
  const joined = ' ' + words.join(' ') + ' ';

  let wrong = MAN_WORDS;       
  if (gender !== 'F') {
    wrong = WOMAN_WORDS;       
  }
  for (const w of wrong) {
    if (joined.includes(' ' + w + ' ')) {
      return false;
    }
  }
  return true;
}


function numberOrNull(text) {
  if (text === '') {
    return null;
  }
  return Number(text);
}


function moveDate(day, shift) {
  return new Date(new Date(day).getTime() + shift).toISOString().slice(0, 10);
}

async function main() {
  console.log('Κατεβάζω το MIMIC-IV demo...');
  const patients = await downloadCsv('patients.csv.gz');
  const labItems = await downloadCsv('d_labitems.csv.gz');
  const labs = await downloadCsv('labevents.csv.gz');
  const diagnoses = await downloadCsv('diagnoses_icd.csv.gz');
  const icd = await downloadCsv('d_icd_diagnoses.csv.gz');
  const prescriptions = await downloadCsv('prescriptions.csv.gz');

  
  const itemNames = {};
  for (const item of labItems) {
    if (item.fluid === 'Blood') {
      itemNames[item.itemid] = item.label;
    }
  }
  
  const icdTitles = {};
  for (const d of icd) {
    icdTitles[d.icd_version + ':' + d.icd_code] = d.long_title;
  }

  
  
  console.log('Αποθηκεύω ' + icd.length + ' κωδικούς ICD...');
  const insertCode = db.prepare('INSERT OR REPLACE INTO icd_codes (code, version, title) VALUES (?, ?, ?)');
  db.exec('BEGIN');
  for (const d of icd) {
    insertCode.run(codes.addDot(d.icd_code, d.icd_version), d.icd_version, d.long_title);
  }
  db.exec('COMMIT');

  const used = []; 
  let indianaWorks = true; 
  const existing = db.prepare("SELECT COUNT(*) AS n FROM users WHERE username LIKE 'patient%'").get().n;
  let added = 0;

  
  
  const men = [];
  const women = [];
  for (const p of patients) {
    if (p.gender === 'F') {
      women.push(p);
    } else {
      men.push(p);
    }
  }
  const mixed = [];
  for (let i = 0; i < men.length || i < women.length; i++) {
    if (i < men.length) {
      mixed.push(men[i]);
    }
    if (i < women.length) {
      mixed.push(women[i]);
    }
  }

  for (const p of mixed) {
    if (added >= HOW_MANY) {
      break;
    }
    const id = 'mm-' + p.subject_id;
    if (db.prepare('SELECT id FROM patients WHERE id = ?').get(id)) {
      continue; 
    }

    
    const byDay = {};
    for (const l of labs) {
      if (l.subject_id !== p.subject_id || !itemNames[l.itemid] || l.valuenum === '') {
        continue;
      }
      const day = l.charttime.slice(0, 10);
      if (!byDay[day]) {
        byDay[day] = [];
      }
      const name = LAB_NAMES[itemNames[l.itemid]] || itemNames[l.itemid];

      
      let already = false;
      for (const v of byDay[day]) {
        if (v.name === name) {
          already = true;
        }
      }
      if (!already && byDay[day].length < 15) {
        byDay[day].push({
          name: name,
          value: Number(l.valuenum),
          unit: l.valueuom,
          low: numberOrNull(l.ref_range_lower),
          high: numberOrNull(l.ref_range_upper),
        });
      }
    }

    
    let days = [];
    for (const d in byDay) {
      if (byDay[d].length >= 3) {
        days.push(d);
      }
    }
    days.sort();
    days.reverse();
    days = days.slice(0, 3);
    if (days.length === 0) {
      continue;
    }

    
    
    const shift = Date.now() - 14 * 86400000 - new Date(days[0]).getTime();

    
    const myDiagnoses = [];
    let count = 0;
    for (const d of diagnoses) {
      if (d.subject_id !== p.subject_id) {
        continue;
      }
      count++;
      if (count > 4) {
        break;
      }
      const title = icdTitles[d.icd_version + ':' + d.icd_code];
      if (title) {
        let system = 'ICD-9-CM';
        if (d.icd_version === '10') {
          system = 'ICD-10-CM';
        }
        myDiagnoses.push({ title: title, code: codes.addDot(d.icd_code, d.icd_version), system: system });
      }
    }

    
    const myMeds = [];
    for (const r of prescriptions) {
      if (r.subject_id === p.subject_id && !myMeds.includes(r.drug)) {
        myMeds.push(r.drug);
      }
    }
    const medications = [];
    for (const m of myMeds.slice(0, 5)) {
      medications.push({ name: m, dose: '', active: true });
    }

    
    const n = existing + added;
    let firstNames = MEN;
    let sex = 'Άνδρας';
    if (p.gender === 'F') {
      firstNames = WOMEN;
      sex = 'Γυναίκα';
    }
    const name = firstNames[n % firstNames.length] + ' ' + LAST_NAMES[n % LAST_NAMES.length];
    const birthDate = (new Date().getFullYear() - Number(p.anchor_age)) + '-06-15';
    const history = ['Ασθενής ' + p.subject_id + ' του MIMIC-IV demo (το όνομα είναι φτιαχτό)'];

    db.prepare('INSERT INTO patients (id, name, birth_date, sex, history, allergies, medications, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, name, birthDate, sex, JSON.stringify(history), '[]', JSON.stringify(medications), 'MIMIC-IV demo');

    for (let i = 0; i < days.length; i++) {
      database.addRecord({
        id: id + '-lab' + i, patientId: id, type: 'lab', category: 'blood', title: 'Εξετάσεις αίματος',
        date: moveDate(days[i], shift), author: 'Εργαστήριο (MIMIC-IV)', values: byDay[days[i]], source: 'MIMIC-IV demo',
      });
    }
    for (let i = 0; i < myDiagnoses.length; i++) {
      database.addRecord({
        id: id + '-dx' + i, patientId: id, type: 'diagnosis', category: 'diagnosis', title: myDiagnoses[i].title,
        date: moveDate(days[0], shift), author: 'Νοσοκομείο (MIMIC-IV)', status: 'Από νοσηλεία',
        code: myDiagnoses[i].code, codeSystem: myDiagnoses[i].system, source: 'MIMIC-IV demo',
      });
    }

    
    
    try {
      let heart = false;
      for (const d of myDiagnoses) {
        if (d.title.toLowerCase().includes('heart failure')) {
          heart = true;
        }
      }

      let rows = [];
      if (indianaWorks) {
        let query = 'no acute cardiopulmonary';
        if (heart) {
          query = 'cardiomegaly';
        }
        try {
          rows = await searchImages('ayyuce/Indiana_University_Chest_X-ray_Collection', query);
        } catch (err) {
          indianaWorks = false;
          console.log('  (Indiana University: ' + err.message + ', οι ακτινογραφίες θα έρθουν από τη ROCOv2)');
        }
      }

      
      let xray = null;
      for (const r of rows) {
        if (!used.includes('iu' + r.row_idx) && r.row.image && (r.row.report || '').toUpperCase().includes('IMPRESSION') && fitsSex(r.row.report, p.gender)) {
          xray = r;
          break;
        }
      }

      let findings = '';
      let impression = '';
      let credit = 'Indiana University Chest X-ray Collection';
      let usedKey = '';
      if (xray) {
        
        const parts = xray.row.report.replace(/FINDINGS:\s*/i, '').split(/IMPRESSION:\s*/i);
        findings = parts[0];
        impression = parts[1];
        usedKey = 'iu' + xray.row_idx;
      } else {
        const roco = await searchImages('eltorio/ROCOv2-radiology', 'chest x-ray');
        for (const r of roco) {
          if (!used.includes('roco' + r.row_idx) && r.row.image && fitsSex(r.row.caption, p.gender)) {
            xray = r;
            break;
          }
        }
        if (xray) {
          findings = xray.row.caption;
          credit = 'ROCOv2';
          usedKey = 'roco' + xray.row_idx;
        }
      }

      if (xray) {
        used.push(usedKey);
        database.addRecord({
          id: id + '-xr', patientId: id, type: 'imaging', category: 'xray', title: 'Ακτινογραφία θώρακος', date: moveDate(days[0], shift),
          author: 'Ακτινολογικό', modality: 'DX', bodyPart: 'Θώρακας', text: (findings || '').trim(), impression: (impression || '').trim(),
        });
        await downloadImage(xray.row.image.src, id + '-xr.jpg');
        db.prepare('INSERT INTO images (record_id, file, credit) VALUES (?, ?, ?)').run(id + '-xr', id + '-xr.jpg', credit);
      }
    } catch (err) {
      console.log('  (χωρίς ακτινογραφία: ' + err.message + ')');
    }

    
    try {
      let brain = false;
      for (const d of myDiagnoses) {
        if (d.title.toLowerCase().includes('cerebr') || d.title.toLowerCase().includes('stroke')) {
          brain = true;
        }
      }

      let query = 'CT chest';
      let category = 'ct';
      let title = 'Αξονική θώρακος';
      let modality = 'CT';
      let bodyPart = 'Θώρακας';
      if (brain) {
        query = 'MRI brain';
        category = 'mri';
        title = 'Μαγνητική εγκεφάλου';
        modality = 'MR';
        bodyPart = 'Εγκέφαλος';
      }

      const rows = await searchImages('eltorio/ROCOv2-radiology', query);
      let scan = null;
      for (const r of rows) {
        if (!used.includes('roco' + r.row_idx) && r.row.image && fitsSex(r.row.caption, p.gender)) {
          scan = r;
          break;
        }
      }

      if (scan) {
        used.push('roco' + scan.row_idx);
        database.addRecord({
          id: id + '-sc', patientId: id, type: 'imaging', category: category, title: title,
          date: moveDate(days[0], shift), author: 'Ακτινολογικό', modality: modality, bodyPart: bodyPart, text: scan.row.caption,
        });
        await downloadImage(scan.row.image.src, id + '-sc.jpg');
        db.prepare('INSERT INTO images (record_id, file, credit) VALUES (?, ?, ?)').run(id + '-sc', id + '-sc.jpg', 'ROCOv2');
      }
    } catch (err) {
      console.log('  (χωρίς μαγνητική/αξονική: ' + err.message + ')');
    }

    
    const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString();
    db.prepare('INSERT INTO appointments (id, patient_id, doctor_id, type, starts_at, status, specialty, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run('v-' + id, id, 'd1', 'chat', twoWeeksAgo, 'done', 'Γενική Ιατρική', 'Επίσκεψη μετά από νοσηλεία');

    
    added++;
    const username = 'patient' + (existing + added);
    db.prepare('INSERT INTO users (id, username, password, role, name, patient_id, email) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('u-' + id, username, database.hashPassword('demo1234'), 'patient', name, id, username + '@maicarebridge.cy');
    console.log('✓ ' + username + ': ' + name + ' (' + days.length + ' εξετάσεις, ' + myDiagnoses.length + ' διαγνώσεις)');
  }

  console.log('Έτοιμο: ' + added + ' ασθενείς. Κωδικός: demo1234');
}


if (require.main === module) {
  main().catch(function (err) {
    console.error('Σφάλμα: ' + err.message);
  });
}

module.exports = { main, parseCsv, fitsSex };
