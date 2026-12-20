




const CHAPTERS = [
  { id: 'I', from: 'A00', to: 'B99', title: 'Λοιμώδη και παρασιτικά νοσήματα' },
  { id: 'II', from: 'C00', to: 'D49', title: 'Νεοπλάσματα' },
  { id: 'III', from: 'D50', to: 'D89', title: 'Νοσήματα αίματος και ανοσοποιητικού' },
  { id: 'IV', from: 'E00', to: 'E90', title: 'Ενδοκρινικά, διατροφικά και μεταβολικά' },
  { id: 'V', from: 'F00', to: 'F99', title: 'Ψυχικές διαταραχές' },
  { id: 'VI', from: 'G00', to: 'G99', title: 'Νευρικό σύστημα' },
  { id: 'VII', from: 'H00', to: 'H59', title: 'Οφθαλμός' },
  { id: 'VIII', from: 'H60', to: 'H95', title: 'Ους' },
  { id: 'IX', from: 'I00', to: 'I99', title: 'Κυκλοφορικό σύστημα' },
  { id: 'X', from: 'J00', to: 'J99', title: 'Αναπνευστικό σύστημα' },
  { id: 'XI', from: 'K00', to: 'K95', title: 'Πεπτικό σύστημα' },
  { id: 'XII', from: 'L00', to: 'L99', title: 'Δέρμα' },
  { id: 'XIII', from: 'M00', to: 'M99', title: 'Μυοσκελετικό σύστημα' },
  { id: 'XIV', from: 'N00', to: 'N99', title: 'Ουρογεννητικό σύστημα' },
  { id: 'XV', from: 'O00', to: 'O9A', title: 'Κύηση και τοκετός' },
  { id: 'XVI', from: 'P00', to: 'P96', title: 'Περιγεννητική περίοδος' },
  { id: 'XVII', from: 'Q00', to: 'Q99', title: 'Συγγενείς ανωμαλίες' },
  { id: 'XVIII', from: 'R00', to: 'R99', title: 'Συμπτώματα και μη φυσιολογικά ευρήματα' },
  { id: 'XIX', from: 'S00', to: 'T98', title: 'Κακώσεις και δηλητηριάσεις', accident: true },
  { id: 'XX', from: 'V00', to: 'Y99', title: 'Εξωτερικά αίτια (ατυχήματα)', accident: true },
  { id: 'XXI', from: 'Z00', to: 'Z99', title: 'Παράγοντες που επηρεάζουν την υγεία' },
  { id: 'XXII', from: 'U00', to: 'U99', title: 'Ειδικοί σκοποί' },
];



const ICD9_CHAPTERS = [
  { from: 1, to: 139, chapter: 'I' },
  { from: 140, to: 239, chapter: 'II' },
  { from: 240, to: 279, chapter: 'IV' },
  { from: 280, to: 289, chapter: 'III' },
  { from: 290, to: 319, chapter: 'V' },
  { from: 320, to: 389, chapter: 'VI' },
  { from: 390, to: 459, chapter: 'IX' },
  { from: 460, to: 519, chapter: 'X' },
  { from: 520, to: 579, chapter: 'XI' },
  { from: 580, to: 629, chapter: 'XIV' },
  { from: 630, to: 679, chapter: 'XV' },
  { from: 680, to: 709, chapter: 'XII' },
  { from: 710, to: 739, chapter: 'XIII' },
  { from: 740, to: 759, chapter: 'XVII' },
  { from: 760, to: 779, chapter: 'XVI' },
  { from: 780, to: 799, chapter: 'XVIII' },
  { from: 800, to: 999, chapter: 'XIX' },
];

function findChapterById(id) {
  for (const c of CHAPTERS) {
    if (c.id === id) {
      return c;
    }
  }
  return null;
}


function chapterOf(code, system) {
  if (!code) {
    return null;
  }
  code = String(code).toUpperCase();

  if (system === 'ICD-9-CM') {
    if (code.startsWith('E')) {
      return findChapterById('XX'); 
    }
    if (code.startsWith('V')) {
      return findChapterById('XXI');
    }
    const number = Number(code.slice(0, 3));
    for (const c of ICD9_CHAPTERS) {
      if (number >= c.from && number <= c.to) {
        return findChapterById(c.chapter);
      }
    }
    return null;
  }

  
  if (system && !system.startsWith('ICD-10')) {
    return null;
  }

  
  const start = code.slice(0, 3);
  for (const c of CHAPTERS) {
    if (start >= c.from && start <= c.to) {
      return c;
    }
  }
  return null;
}


function isAccident(code, system) {
  const chapter = chapterOf(code, system);
  if (chapter && chapter.accident) {
    return true;
  }
  return false;
}


function addDot(code, version) {
  code = String(code).trim().toUpperCase();
  let split = 3;
  if (String(version) === '9' && code.startsWith('E')) {
    split = 4;
  }
  if (code.length <= split) {
    return code;
  }
  return code.slice(0, split) + '.' + code.slice(split);
}


const FHIR_SYSTEMS = {
  'ICD-10': 'http://hl7.org/fhir/sid/icd-10',
  'ICD-10-CM': 'http://hl7.org/fhir/sid/icd-10-cm',
  'ICD-9-CM': 'http://hl7.org/fhir/sid/icd-9-cm',
  'LOINC': 'http://loinc.org',
  'SNOMED CT': 'http://snomed.info/sct',
};


function systemName(url) {
  for (const name in FHIR_SYSTEMS) {
    if (FHIR_SYSTEMS[name] === url) {
      return name;
    }
  }
  return null;
}


const LOINC_BLOOD = {
  'Αιμοσφαιρίνη': '718-7', 'Hemoglobin': '718-7',
  'Αιματοκρίτης': '4544-3', 'Hematocrit': '4544-3',
  'Λευκά αιμοσφαίρια': '6690-2', 'White Blood Cells': '6690-2',
  'Αιμοπετάλια': '777-3', 'Platelet Count': '777-3',
  'Ερυθρά': '789-8', 'Red Blood Cells': '789-8',
  'Γλυκόζη': '2345-7', 'Glucose': '2345-7',
  'Σάκχαρο νηστείας': '1558-6',
  'HbA1c': '4548-4',
  'Κρεατινίνη': '2160-0', 'Creatinine': '2160-0',
  'Ουρία': '3094-0', 'Urea Nitrogen': '3094-0',
  'Νάτριο': '2951-2', 'Sodium': '2951-2',
  'Κάλιο': '2823-3', 'Potassium': '2823-3',
  'Χλώριο': '2075-0', 'Chloride': '2075-0',
  'Φερριτίνη': '2276-4',
  'Βιταμίνη D': '62292-8',
  'LDL χοληστερόλη': '13457-7',
  'HDL χοληστερόλη': '2085-9',
  'Ολική χοληστερόλη': '2093-3',
  'Τριγλυκερίδια': '2571-8',
  'TSH': '3016-3',
  'FT4': '3024-7',
  'CRP': '1988-5',
};
const LOINC_URINE = {
  'pH': '5803-2',
  'Ειδικό βάρος': '5811-5',
  'Πρωτεΐνη': '5804-0',
  'Γλυκόζη': '5792-7',
  'Ερυθρά': '13945-1',
};


function loincFor(name, category) {
  if (category === 'urine' && LOINC_URINE[name]) {
    return LOINC_URINE[name];
  }
  if (LOINC_BLOOD[name]) {
    return LOINC_BLOOD[name];
  }
  return null;
}

module.exports = { CHAPTERS, chapterOf, isAccident, addDot, FHIR_SYSTEMS, systemName, loincFor };
