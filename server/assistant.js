




const ollama = require('./ollama');
const explanations = require('./explanations');
const normalize = explanations.normalize;



const KINDS = [
  { name: 'εξετάσεις αίματος', words: ['αιματ', 'aimat'] },
  { name: 'εξετάσεις ούρων', words: ['ουρων', 'ourwn'] },
  { name: 'ακτινογραφίες', words: ['ακτινογρ', 'aktinogr', 'xray'] },
  { name: 'μαγνητικές', words: ['μαγνητικ', 'magnitik', 'mri'] },
  { name: 'αξονικές', words: ['αξονικ', 'axonik'] },
  { name: 'υπέρηχοι', words: ['υπερηχ', 'yperix', 'iperix'] },
  { name: 'γνωματεύσεις', words: ['γνωματευσ', 'gnomateus'] },
  { name: 'διαγνώσεις', words: ['διαγνωσ', 'diagnos'] },
  { name: 'απεικονίσεις', words: ['απεικον', 'apeikon'] },
  { name: 'εξετάσεις', words: ['εξετασ', 'eksetas'] },
];


function isKind(kindName, r) {
  if (kindName === 'εξετάσεις αίματος') return r.category === 'blood';
  if (kindName === 'εξετάσεις ούρων') return r.category === 'urine';
  if (kindName === 'ακτινογραφίες') return r.category === 'xray';
  if (kindName === 'μαγνητικές') return r.category === 'mri';
  if (kindName === 'αξονικές') return r.category === 'ct';
  if (kindName === 'υπέρηχοι') return r.category === 'ultrasound' || r.category === 'echo';
  if (kindName === 'γνωματεύσεις') return r.type === 'report';
  if (kindName === 'διαγνώσεις') return r.type === 'diagnosis';
  if (kindName === 'απεικονίσεις') return r.type === 'imaging';
  if (kindName === 'εξετάσεις') return r.type === 'lab' || r.type === 'imaging';
  return false;
}


function findRecords(kindName, records) {
  const found = [];
  for (const r of records) {
    if (isKind(kindName, r)) {
      found.push(r);
    }
  }
  return found;
}


const SYMPTOMS = ['πονα', 'πονο', 'πονει', 'pona', 'ponei', 'ζαλ', 'πυρετ', 'βηχ', 'ναυτ', 'δυσπνοι', 'δεν νιωθω καλα', 'δεν αισθανομαι καλα', 'den niwthw kala', 'den niotho kala'];
const DOCTOR = ['γιατρ', 'giatr', 'ραντεβου', 'rantevou'];
const SHOW = ['δειξε', 'deikse', 'βρεσ', 'vres', 'ποτε εκανα'];
const LATEST = ['τελευται', 'teleutai', 'πιο προσφατ'];
const MORE = ['περισσοτερ', 'λεπτομερει', 'εξηγ', 'τι σημαινει', 'τι δειχνει', 'perissoter', 'eksig', 'leptomer'];
const WHAT_IS = ['τι ειναι', 'τι δειχνει', 'τι σημαινει', 'ti einai'];
const ALLERGIES = ['αλλεργ', 'allerg'];
const MEDICATIONS = ['φαρμακ', 'farmak'];


function hasWord(text, words) {
  for (const w of words) {
    if (text.includes(w)) {
      return true;
    }
  }
  return false;
}


function describe(r) {
  let text = '**' + r.title + '** (' + r.date + ')';

  if (r.values) {
    
    const out = [];
    for (const v of r.values) {
      if (typeof v.value === 'number' && v.high !== null && v.high !== undefined && (v.value > v.high || v.value < (v.low || 0))) {
        out.push(v.name + ' ' + v.value + ' ' + v.unit);
      }
    }
    if (out.length > 0) {
      text += '\nΕκτός ορίων: ' + out.join(', ');
    } else {
      text += '\nΌλες οι τιμές είναι μέσα στα όρια.';
    }
  } else if (r.impression) {
    text += '\n' + (r.text || '') + '\n**Συμπέρασμα ακτινολόγου:** ' + r.impression;
  } else if (r.text) {
    text += '\n' + r.text;
  }
  return text;
}



async function answer(question, patient, records, recordId) {
  const q = normalize(question);

  
  let kind = null;
  for (const k of KINDS) {
    if (hasWord(q, k.words)) {
      kind = k;
      break;
    }
  }

  
  if (patient && hasWord(q, SYMPTOMS) && !hasWord(q, SHOW) && !hasWord(q, MORE)) {
    return {
      text: 'Λυπάμαι που δεν νιώθετε καλά. Κάντε τον έλεγχο συμπτωμάτων για να ετοιμάσουμε σύνοψη για τον γιατρό. Αν έχετε έντονο πόνο στο στήθος ή δύσπνοια, καλέστε το 112.',
      action: 'symptoms',
    };
  }

  
  if (patient && hasWord(q, DOCTOR) && !hasWord(q, SHOW)) {
    return { text: 'Μπορείτε να κλείσετε ραντεβού με έναν διαθέσιμο γιατρό.', action: 'book' };
  }

  
  
  if (hasWord(q, MORE) && records.length > 0) {
    let found = null;
    if (kind && kind.name !== 'εξετάσεις') {
      found = findRecords(kind.name, records)[0];
    } else {
      for (const r of records) {
        if (r.id === recordId) {
          found = r;
          break;
        }
      }
      if (!found && kind) {
        found = findRecords(kind.name, records)[0];
      }
    }

    if (found) {
      const details = explanations.explainInDetail(found, records);
      const reply = await ollama.explain(found, details);
      if (reply) {
        return { text: reply, recordIds: [found.id], source: 'ollama' };
      }
      return { text: details, recordIds: [found.id] };
    }
  }

  
  if (patient && hasWord(q, ALLERGIES)) {
    const list = [];
    for (const a of patient.allergies) {
      list.push(a.name + ' (' + a.reaction + ')');
    }
    if (list.length > 0) {
      return { text: 'Αλλεργίες: ' + list.join(', ') };
    }
    return { text: 'Δεν υπάρχουν καταγεγραμμένες αλλεργίες.' };
  }

  
  if (patient && hasWord(q, MEDICATIONS)) {
    const list = [];
    for (const m of patient.medications) {
      if (m.active) {
        list.push(m.name + ' ' + (m.dose || ''));
      }
    }
    if (list.length > 0) {
      return { text: 'Φάρμακα: ' + list.join(', ') };
    }
    return { text: 'Δεν υπάρχουν φάρμακα αυτή τη στιγμή.' };
  }

  
  if (kind && records.length > 0) {
    const found = findRecords(kind.name, records);
    if (found.length === 0) {
      return { text: 'Δεν βρήκα ' + kind.name + ' στον φάκελο.' };
    }
    
    if (hasWord(q, LATEST) || found.length === 1) {
      return { text: describe(found[0]), recordIds: [found[0].id] };
    }
    
    const ids = [];
    for (const r of found.slice(0, 8)) {
      ids.push(r.id);
    }
    return { text: 'Βρήκα ' + found.length + ' ' + kind.name + ':', recordIds: ids };
  }

  
  if (hasWord(q, WHAT_IS)) {
    const general = explanations.explainTest(question);
    if (general) {
      return { text: general };
    }
  }

  
  const reply = await ollama.ask(question, patient, records);
  if (reply) {
    return { text: reply, source: 'ollama' };
  }
  return { text: 'Δεν κατάλαβα την ερώτηση. Δοκιμάστε π.χ. «Δείξε μου την τελευταία εξέταση αίματος», «Πες μου περισσότερα» ή «Τι είναι η χοληστερίνη;». Για γενικές ερωτήσεις χρειάζεται να τρέχει το Ollama.' };
}

module.exports = { answer };
