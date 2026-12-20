






const express = require('express');
const crypto = require('crypto');
const database = require('../db');
const auth = require('../auth');
const codes = require('../codes');

const db = database.db;
const router = express.Router();

const RECORD_ID = 'urn:maicarebridge:record'; 
const LOINC = 'http://loinc.org';


function toBase64(text) {
  return Buffer.from(text || '', 'utf8').toString('base64');
}
function fromBase64(data) {
  return Buffer.from(data || '', 'base64').toString('utf8');
}


function htmlList(items) {
  let html = '<div xmlns="http://www.w3.org/1999/xhtml"><ul>';
  if (items.length === 0) {
    html += '<li>Καμία καταχώρηση</li>';
  }
  for (const item of items) {
    
    html += '<li>' + String(item).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</li>';
  }
  html += '</ul></div>';
  return { status: 'generated', div: html };
}







function hasValue(x) {
  return x !== null && x !== undefined;
}

function makePatient(patient) {
  let gender = 'unknown';
  if (patient.sex === 'Άνδρας') {
    gender = 'male';
  }
  if (patient.sex === 'Γυναίκα') {
    gender = 'female';
  }

  const telecom = [];
  if (patient.phone) {
    telecom.push({ system: 'phone', value: patient.phone });
  }
  if (patient.email) {
    telecom.push({ system: 'email', value: patient.email });
  }

  const resource = {
    resourceType: 'Patient',
    id: patient.id,
    identifier: [{ system: 'urn:maicarebridge:patient', value: patient.id }],
    name: [{ text: patient.name }],
    gender: gender,
    telecom: telecom,
  };
  if (patient.birthDate) {
    resource.birthDate = patient.birthDate;
  }
  if (patient.address) {
    resource.address = [{ text: patient.address }];
  }
  return resource;
}

function makeAllergy(allergy, subject) {
  let severity = 'moderate';
  if (allergy.severity === 'Ήπια') {
    severity = 'mild';
  }
  if (allergy.severity === 'Σοβαρή') {
    severity = 'severe';
  }
  return {
    resourceType: 'AllergyIntolerance',
    clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active' }] },
    code: { text: allergy.name },
    patient: subject,
    reaction: [{ manifestation: [{ text: allergy.reaction || allergy.name }], severity: severity }],
  };
}

function makeMedication(medication, subject) {
  let status = 'stopped';
  if (medication.active) {
    status = 'active';
  }
  const resource = {
    resourceType: 'MedicationStatement',
    status: status,
    medicationCodeableConcept: { text: medication.name },
    subject: subject,
  };
  if (medication.dose) {
    resource.dosage = [{ text: medication.dose }];
  }
  if (medication.since) {
    resource.effectivePeriod = { start: medication.since };
  }
  return resource;
}


function makeCondition(record, subject) {
  const code = { text: record.title };
  if (record.code) {
    let system = codes.FHIR_SYSTEMS[record.codeSystem];
    if (!system) {
      system = codes.FHIR_SYSTEMS['ICD-10'];
    }
    code.coding = [{ system: system, code: record.code, display: record.title }];
  }

  let clinical = 'active';
  if (record.status && record.status.includes('Επιλύθηκε')) {
    clinical = 'resolved';
  }

  const resource = {
    resourceType: 'Condition',
    identifier: [{ system: RECORD_ID, value: record.id }],
    clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: clinical }] },
    verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed' }] },
    code: code,
    subject: subject,
    onsetDateTime: record.date,
  };
  if (record.text) {
    resource.note = [{ text: record.text }];
  }
  return resource;
}


function makeObservation(v, date, subject) {
  const code = { text: v.name };
  if (v.code) {
    code.coding = [{ system: LOINC, code: v.code, display: v.name }];
  }

  const observation = {
    resourceType: 'Observation',
    status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }],
    code: code,
    subject: subject,
    effectiveDateTime: date,
  };

  if (typeof v.value === 'number') {
    observation.valueQuantity = { value: v.value, unit: v.unit };
  } else {
    observation.valueString = String(v.value);
  }

  
  if (hasValue(v.low) || hasValue(v.high)) {
    const range = {};
    if (hasValue(v.low)) {
      range.low = { value: v.low, unit: v.unit };
    }
    if (hasValue(v.high)) {
      range.high = { value: v.high, unit: v.unit };
    }
    observation.referenceRange = [range];
  }

  
  const interpretation = 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation';
  if (typeof v.value === 'number' && hasValue(v.high)) {
    if (v.value > v.high) {
      observation.interpretation = [{ coding: [{ system: interpretation, code: 'H' }] }];
    }
    if (v.value < (v.low || 0)) {
      observation.interpretation = [{ coding: [{ system: interpretation, code: 'L' }] }];
    }
  }
  return observation;
}


function makeReport(record, category, subject) {
  return {
    resourceType: 'DiagnosticReport',
    identifier: [{ system: RECORD_ID, value: record.id }],
    status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0074', code: category }] }],
    code: { text: record.title },
    subject: subject,
    effectiveDateTime: record.date,
  };
}


function makeDocument(record, subject) {
  return {
    resourceType: 'DocumentReference',
    identifier: [{ system: RECORD_ID, value: record.id }],
    status: 'current',
    type: { text: record.title },
    subject: subject,
    date: record.date + 'T00:00:00Z',
    content: [{ attachment: { contentType: 'text/plain; charset=utf-8', data: toBase64(record.text), title: record.title } }],
  };
}


function makeSection(title, loincCode, lines, refs) {
  const section = { title: title };
  if (loincCode) {
    section.code = { coding: [{ system: LOINC, code: loincCode }] };
  }
  section.text = htmlList(lines);
  if (refs.length > 0) {
    section.entry = refs;
  }
  return section;
}

router.get('/fhir/patients/:id', auth.requireLogin, function (req, res) {
  if (!auth.canSeePatient(req, req.params.id)) {
    return res.status(403).json({ error: 'Δεν έχετε πρόσβαση' });
  }
  const patient = database.getPatient(req.params.id);
  if (!patient) {
    return res.status(404).json({ error: 'Δεν βρέθηκε' });
  }
  const records = database.getRecords(patient.id);

  
  const entries = [];

  
  const patientUrl = 'urn:uuid:' + crypto.randomUUID();
  entries.push({ fullUrl: patientUrl, resource: makePatient(patient) });
  const subject = { reference: patientUrl, display: patient.name };

  
  const allergyRefs = [];
  const allergyLines = [];
  for (const a of patient.allergies) {
    const url = 'urn:uuid:' + crypto.randomUUID();
    entries.push({ fullUrl: url, resource: makeAllergy(a, subject) });
    allergyRefs.push({ reference: url });
    allergyLines.push(a.name + ' (' + (a.reaction || '') + ')');
  }

  
  const medicationRefs = [];
  const medicationLines = [];
  for (const m of patient.medications) {
    const resource = makeMedication(m, subject);
    const url = 'urn:uuid:' + crypto.randomUUID();
    entries.push({ fullUrl: url, resource: resource });
    medicationRefs.push({ reference: url });
    medicationLines.push(m.name + ' – ' + resource.status);
  }

  
  const problemRefs = [];
  const problemLines = [];
  const resultRefs = [];
  const resultLines = [];
  const noteRefs = [];
  const noteLines = [];

  for (const r of records) {
    if (r.type === 'diagnosis') {
      const url = 'urn:uuid:' + crypto.randomUUID();
      entries.push({ fullUrl: url, resource: makeCondition(r, subject) });
      problemRefs.push({ reference: url });
      if (r.code) {
        problemLines.push(r.title + ' [' + r.code + ']');
      } else {
        problemLines.push(r.title);
      }
    } else if (r.type === 'lab') {
      
      const results = [];
      for (const v of r.values || []) {
        const url = 'urn:uuid:' + crypto.randomUUID();
        entries.push({ fullUrl: url, resource: makeObservation(v, r.date, subject) });
        results.push({ reference: url });
      }
      const report = makeReport(r, 'LAB', subject);
      report.result = results;
      const url = 'urn:uuid:' + crypto.randomUUID();
      entries.push({ fullUrl: url, resource: report });
      resultRefs.push({ reference: url });
      resultLines.push(r.date + ' ' + r.title);
    } else if (r.type === 'imaging') {
      const report = makeReport(r, 'RAD', subject);
      if (r.impression) {
        report.conclusion = r.impression;
      }
      if (r.text) {
        report.presentedForm = [{ contentType: 'text/plain; charset=utf-8', data: toBase64(r.text), title: 'Ευρήματα' }];
      }
      const url = 'urn:uuid:' + crypto.randomUUID();
      entries.push({ fullUrl: url, resource: report });
      resultRefs.push({ reference: url });
      resultLines.push(r.date + ' ' + r.title);
    } else {
      
      const url = 'urn:uuid:' + crypto.randomUUID();
      entries.push({ fullUrl: url, resource: makeDocument(r, subject) });
      noteRefs.push({ reference: url });
      noteLines.push(r.date + ' ' + r.title);
    }
  }

  
  const composition = {
    resourceType: 'Composition',
    status: 'final',
    type: { coding: [{ system: LOINC, code: '60591-5', display: 'Patient summary Document' }] },
    subject: subject,
    date: new Date().toISOString(),
    author: [{ display: 'mAICareBridge' }],
    title: 'Περίληψη ασθενή – ' + patient.name,
    section: [
      makeSection('Αλλεργίες', '48765-2', allergyLines, allergyRefs),
      makeSection('Φάρμακα', '10160-0', medicationLines, medicationRefs),
      makeSection('Διαγνώσεις', '11450-4', problemLines, problemRefs),
      makeSection('Αποτελέσματα εξετάσεων', '30954-2', resultLines, resultRefs),
      makeSection('Γνωματεύσεις και επισκέψεις', null, noteLines, noteRefs),
    ],
  };
  entries.unshift({ fullUrl: 'urn:uuid:' + crypto.randomUUID(), resource: composition });

  res.json({
    resourceType: 'Bundle',
    identifier: { system: 'urn:maicarebridge:bundle', value: crypto.randomUUID() },
    type: 'document',
    timestamp: new Date().toISOString(),
    entry: entries,
  });
});





function conceptText(concept) {
  if (!concept) {
    return '';
  }
  if (concept.text) {
    return concept.text;
  }
  if (concept.coding && concept.coding.length > 0) {
    return concept.coding[0].display || concept.coding[0].code || '';
  }
  return '';
}


function findCoding(concept, systems) {
  if (!concept || !concept.coding) {
    return null;
  }
  for (const c of concept.coding) {
    if (systems.includes(c.system)) {
      return c;
    }
  }
  return null;
}


function dateOf(value) {
  if (!value) {
    return new Date().toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}


function textHasAny(text, words) {
  for (const w of words) {
    if (text.includes(w)) {
      return true;
    }
  }
  return false;
}


function imagingCategory(text) {
  const t = text.toLowerCase();
  if (textHasAny(t, ['x-ray', 'xray', 'radiograph', 'ακτινογρ'])) {
    return 'xray';
  }
  if (textHasAny(t, ['mri', 'magnetic', 'μαγνητ'])) {
    return 'mri';
  }
  
  if (/\bct\b/.test(t) || textHasAny(t, ['computed', 'αξονικ'])) {
    return 'ct';
  }
  if (textHasAny(t, ['ultrasound', 'echo', 'υπερηχ'])) {
    return 'ultrasound';
  }
  return null;
}


function hasCategory(resource, codeList) {
  let categories = resource.category || [];
  
  if (!Array.isArray(categories)) {
    categories = [categories];
  }
  for (const c of categories) {
    for (const coding of c.coding || []) {
      if (codeList.includes(coding.code)) {
        return true;
      }
    }
  }
  return false;
}


function observationToValue(o) {
  let value = null;
  let unit = '';
  if (o.valueQuantity) {
    value = o.valueQuantity.value;
    unit = o.valueQuantity.unit || o.valueQuantity.code || '';
  } else if (o.valueString !== undefined) {
    value = o.valueString;
  } else if (o.valueCodeableConcept) {
    value = conceptText(o.valueCodeableConcept);
  }

  let low = null;
  let high = null;
  if (o.referenceRange && o.referenceRange.length > 0) {
    const range = o.referenceRange[0];
    if (range.low && range.low.value !== undefined) {
      low = range.low.value;
    }
    if (range.high && range.high.value !== undefined) {
      high = range.high.value;
    }
  }

  const v = { name: conceptText(o.code), value: value, unit: unit, low: low, high: high };
  const loinc = findCoding(o.code, [LOINC]);
  if (loinc) {
    v.code = loinc.code;
  }
  return v;
}


function findResource(ref, byReference) {
  if (!ref || !ref.reference) {
    return null;
  }
  return byReference[ref.reference] || null;
}



function recordId(resource, patientId) {
  let key = resource.id;
  if (!key) {
    key = crypto.createHash('sha1').update(JSON.stringify(resource)).digest('hex').slice(0, 12);
  }
  return 'fhir-' + patientId + '-' + resource.resourceType + '-' + key;
}


function alreadyMine(resource, myIds) {
  for (const id of resource.identifier || []) {
    if (id.system === RECORD_ID && myIds.includes(id.value)) {
      return true;
    }
  }
  return false;
}


function nameInList(list, name) {
  for (const item of list) {
    if (item.name.toLowerCase() === name.toLowerCase()) {
      return true;
    }
  }
  return false;
}


function importCondition(r, patientId) {
  const coding = findCoding(r.code, [codes.FHIR_SYSTEMS['ICD-10'], codes.FHIR_SYSTEMS['ICD-10-CM'], codes.FHIR_SYSTEMS['ICD-9-CM'], codes.FHIR_SYSTEMS['SNOMED CT']]);

  let status = 'Ενεργή';
  const clinical = findCoding(r.clinicalStatus, ['http://terminology.hl7.org/CodeSystem/condition-clinical']);
  if (clinical && (clinical.code === 'resolved' || clinical.code === 'inactive' || clinical.code === 'remission')) {
    status = 'Επιλύθηκε';
  }

  let text = null;
  if (r.note && r.note.length > 0) {
    text = r.note[0].text;
  }

  const record = {
    id: recordId(r, patientId),
    patientId: patientId,
    type: 'diagnosis',
    category: 'diagnosis',
    title: conceptText(r.code) || 'Διάγνωση',
    date: dateOf(r.onsetDateTime || r.recordedDate),
    author: 'Εισαγωγή FHIR',
    status: status,
    text: text,
    source: 'FHIR',
  };
  if (coding) {
    record.code = coding.code;
    record.codeSystem = codes.systemName(coding.system);
  }
  database.addRecord(record);
}



function importReport(r, patientId, byReference, usedObservations) {
  const values = [];
  for (const ref of r.result || []) {
    const o = findResource(ref, byReference);
    if (o && o.resourceType === 'Observation') {
      values.push(observationToValue(o));
      usedObservations.push(o);
    }
  }
  const title = conceptText(r.code) || 'Εξέταση';
  const date = dateOf(r.effectiveDateTime || r.issued);

  
  let isLab = false;
  if (hasCategory(r, ['LAB', 'laboratory'])) {
    isLab = true;
  }
  if (values.length > 0 && !hasCategory(r, ['RAD', 'imaging'])) {
    isLab = true;
  }

  if (isLab) {
    let category = 'blood';
    if (textHasAny(title.toLowerCase(), ['urine', 'ούρ'])) {
      category = 'urine';
    }
    database.addRecord({
      id: recordId(r, patientId), patientId: patientId, type: 'lab', category: category, title: title,
      date: date, author: 'Εισαγωγή FHIR', values: values, source: 'FHIR',
    });
    return 'lab';
  }

  let text = null;
  if (r.presentedForm && r.presentedForm.length > 0 && r.presentedForm[0].data) {
    text = fromBase64(r.presentedForm[0].data);
  }
  database.addRecord({
    id: recordId(r, patientId), patientId: patientId, type: 'imaging', category: imagingCategory(title), title: title,
    date: date, author: 'Εισαγωγή FHIR', text: text, impression: r.conclusion || null, source: 'FHIR',
  });
  return 'imaging';
}


function importDocument(r, patientId) {
  let text = '';
  let title = conceptText(r.type) || r.description || 'Έγγραφο';
  for (const c of r.content || []) {
    if (!c.attachment) {
      continue;
    }
    if (c.attachment.data && String(c.attachment.contentType || '').startsWith('text/')) {
      text = text + fromBase64(c.attachment.data);
    }
    if (c.attachment.title && title === 'Έγγραφο') {
      title = c.attachment.title;
    }
  }
  database.addRecord({
    id: recordId(r, patientId), patientId: patientId, type: 'report', category: 'report', title: title,
    date: dateOf(r.date), author: 'Εισαγωγή FHIR', text: text || null, source: 'FHIR',
  });
}

router.post('/fhir/import', auth.requireLogin, auth.requireRole('patient'), function (req, res) {
  const bundle = req.body;
  if (!bundle || bundle.resourceType !== 'Bundle' || !Array.isArray(bundle.entry)) {
    return res.status(400).json({ error: 'Το αρχείο δεν είναι FHIR Bundle' });
  }

  const patientId = req.user.patientId;
  const patient = database.getPatient(patientId);
  const allergies = patient.allergies;
  const medications = patient.medications;

  
  const resources = [];
  const byReference = {};
  for (const entry of bundle.entry) {
    const r = entry.resource;
    if (!r || !r.resourceType) {
      continue;
    }
    resources.push(r);
    if (entry.fullUrl) {
      byReference[entry.fullUrl] = r;
    }
    if (r.id) {
      byReference[r.resourceType + '/' + r.id] = r;
    }
  }

  
  const myIds = [];
  for (const r of database.getRecords(patientId)) {
    myIds.push(r.id);
  }

  const result = { diagnoses: 0, labs: 0, imaging: 0, documents: 0, allergies: 0, medications: 0, skipped: 0 };
  const usedObservations = []; 

  for (const r of resources) {
    const type = r.resourceType;

    
    if (type !== 'Patient' && type !== 'Composition' && alreadyMine(r, myIds)) {
      result.skipped++;
      for (const ref of r.result || []) {
        const o = findResource(ref, byReference);
        if (o) {
          usedObservations.push(o);
        }
      }
      continue;
    }

    if (type === 'Condition') {
      importCondition(r, patientId);
      result.diagnoses++;
    } else if (type === 'AllergyIntolerance') {
      const name = conceptText(r.code);
      if (name && !nameInList(allergies, name)) {
        let reaction = '';
        if (r.reaction && r.reaction.length > 0 && r.reaction[0].manifestation) {
          reaction = conceptText(r.reaction[0].manifestation[0]);
        }
        allergies.push({ name: name, reaction: reaction, severity: '' });
        result.allergies++;
      }
    } else if (type === 'MedicationStatement' || type === 'MedicationRequest') {
      
      let name = conceptText(r.medicationCodeableConcept);
      if (!name && r.medicationReference) {
        const medication = findResource(r.medicationReference, byReference);
        if (medication) {
          name = conceptText(medication.code);
        }
      }
      if (name && !nameInList(medications, name)) {
        let dose = '';
        const dosage = r.dosage || r.dosageInstruction;
        if (dosage && dosage.length > 0 && dosage[0].text) {
          dose = dosage[0].text;
        }
        medications.push({ name: name, dose: dose, active: r.status === 'active' });
        result.medications++;
      }
    } else if (type === 'DiagnosticReport') {
      const kind = importReport(r, patientId, byReference, usedObservations);
      if (kind === 'lab') {
        result.labs++;
      } else {
        result.imaging++;
      }
    } else if (type === 'DocumentReference') {
      importDocument(r, patientId);
      result.documents++;
    }
  }

  
  const byDay = {};
  for (const o of resources) {
    if (o.resourceType !== 'Observation' || usedObservations.includes(o) || !hasCategory(o, ['laboratory'])) {
      continue;
    }
    if (alreadyMine(o, myIds)) {
      result.skipped++;
      continue;
    }
    const day = dateOf(o.effectiveDateTime || o.issued);
    if (!byDay[day]) {
      byDay[day] = [];
    }
    byDay[day].push(observationToValue(o));
  }
  for (const day in byDay) {
    database.addRecord({
      id: 'fhir-' + patientId + '-lab-' + day, patientId: patientId, type: 'lab', category: 'blood', title: 'Εξετάσεις (εισαγωγή FHIR)',
      date: day, author: 'Εισαγωγή FHIR', values: byDay[day], source: 'FHIR',
    });
    result.labs++;
  }

  
  db.prepare('UPDATE patients SET allergies = ?, medications = ? WHERE id = ?').run(JSON.stringify(allergies), JSON.stringify(medications), patientId);
  db.prepare('INSERT INTO audit_log (at, user_name, action, patient_id) VALUES (?, ?, ?, ?)').run(new Date().toISOString(), req.user.name, 'Εισαγωγή FHIR', patientId);

  res.json(result);
});

module.exports = router;
