
const explanations = require('./explanations');
const normalize = explanations.normalize;



const QUESTIONS = [
  { id: 'onset', text: 'Πότε ξεκίνησε;', type: 'choice', options: ['Μόλις τώρα', 'Σήμερα', 'Χθες', '2–7 μέρες', 'Πάνω από εβδομάδα'] },
  { id: 'start', text: 'Πώς ξεκίνησε;', type: 'choice', options: ['Ξαφνικά', 'Σταδιακά'] },
  { id: 'location', text: 'Πού το νιώθετε;', type: 'choice', options: ['Κεφάλι', 'Λαιμός', 'Στήθος', 'Κοιλιά (πάνω)', 'Κοιλιά (κάτω)', 'Πλάτη ή μέση', 'Χέρια ή πόδια', 'Όλο το σώμα'] },
  { id: 'character', text: 'Πώς είναι;', type: 'choice', options: ['Οξύς πόνος (σαν μαχαιριά)', 'Θαμπός πόνος', 'Σφίξιμο ή πίεση', 'Καύσος', 'Κράμπα', 'Πάλλεται', 'Δεν είναι πόνος'] },
  { id: 'intensity', text: 'Πόσο έντονο είναι; (1 = λίγο, 10 = αφόρητο)', type: 'scale' },
  { id: 'course', text: 'Πώς πάει από τότε που ξεκίνησε;', type: 'choice', options: ['Χειροτερεύει', 'Μένει ίδιο', 'Καλυτερεύει', 'Έρχεται και φεύγει'] },
  { id: 'triggers', text: 'Πότε χειροτερεύει;', type: 'multi', options: ['Με την κίνηση', 'Με βαθιά αναπνοή', 'Μετά το φαγητό', 'Όταν ξαπλώνω', 'Με την προσπάθεια', 'Όταν σηκώνομαι όρθιος'] },
  { id: 'other', text: 'Έχετε και κάτι από αυτά;', type: 'multi', options: ['Πυρετός', 'Ναυτία ή έμετος', 'Διάρροια', 'Βήχας', 'Δύσπνοια', 'Ζάλη', 'Εφίδρωση', 'Εξάνθημα', 'Πονοκέφαλος'] },
  { id: 'redflags', text: 'Ισχύει κάποιο από αυτά;', type: 'multi', options: ['Ο πόνος απλώνει σε χέρι, πλάτη ή σαγόνι', 'Δυσκολία στην ομιλία ή στραβό πρόσωπο', 'Ξαφνική αδυναμία ή μούδιασμα στη μία πλευρά', 'Λιποθύμησα', 'Αίμα σε έμετο ή κόπρανα', 'Σύγχυση'] },
  { id: 'before', text: 'Σας έχει ξανασυμβεί;', type: 'choice', options: ['Πρώτη φορά', 'Έχει ξανασυμβεί'] },
  { id: 'medication', text: 'Πήρατε κάποιο φάρμακο γι’ αυτό;', type: 'choice', options: ['Όχι', 'Ναι, βοήθησε', 'Ναι, δεν βοήθησε'] },
  { id: 'pregnancy', text: 'Υπάρχει περίπτωση να είστε έγκυος;', type: 'choice', options: ['Όχι', 'Ίσως', 'Ναι'], womenOnly: true },
];


function questionsFor(patient) {
  let woman = false;
  if (patient && patient.sex === 'Γυναίκα') {
    woman = true;
  }

  const list = [];
  for (const q of QUESTIONS) {
    if (q.womenOnly && !woman) {
      continue;
    }
    list.push(q);
  }
  return list;
}


const SPECIALTIES = [
  { name: 'Καρδιολογία', words: ['στηθ', 'stith', 'καρδ', 'παλμ', 'ταχυκαρδ'] },
  { name: 'Γαστρεντερολογία', words: ['στομαχ', 'κοιλι', 'εμετ', 'ναυτ', 'διαρροι', 'καουρ'] },
  { name: 'Πνευμονολογία', words: ['βηχ', 'αναπν', 'δυσπν', 'λαχαν'] },
  { name: 'Νευρολογία', words: ['κεφαλ', 'ζαλ', 'μουδιαζ', 'ομιλια'] },
  { name: 'Ορθοπαιδική', words: ['πλατη', 'μεση', 'γονατ', 'ωμο', 'καρπ', 'χερια η ποδια'] },
  { name: 'Δερματολογία', words: ['δερμα', 'εξανθ', 'φαγουρ'] },
];

function findSpecialty(text) {
  const t = normalize(text);
  for (const specialty of SPECIALTIES) {
    for (const word of specialty.words) {
      if (t.includes(word)) {
        return specialty.name;
      }
    }
  }
  return 'Γενική Ιατρική';
}





function isUrgent(complaint, answers) {
  const other = answers.other || [];
  const redflags = answers.redflags || [];

  let chest = false;
  if (normalize(complaint).includes('στηθ') || answers.location === 'Στήθος') {
    chest = true;
  }

  if (redflags.length > 0) {
    return true;
  }
  if (chest && (other.includes('Δύσπνοια') || other.includes('Εφίδρωση'))) {
    return true;
  }
  if (Number(answers.intensity) >= 9) {
    return true;
  }
  return false;
}


function listText(items) {
  if (items && items.length > 0) {
    return items.join(', ');
  }
  return 'κανένα';
}


function lower(value, empty) {
  if (!value) {
    return empty;
  }
  return value.toLowerCase();
}


function makeSummary(complaint, a, patient) {
  const urgent = isUrgent(complaint, a);

  const allergies = [];
  for (const x of patient.allergies) {
    allergies.push(x.name);
  }
  const medications = [];
  for (const m of patient.medications) {
    if (m.active) {
      medications.push(m.name);
    }
  }

  let pregnancy = '';
  if (a.pregnancy) {
    pregnancy = ' Εγκυμοσύνη: ' + a.pregnancy.toLowerCase() + '.';
  }

  let brief = patient.name + ': «' + complaint + '».';
  brief += ' Ξεκίνησε ' + lower(a.start, '') + ' (' + lower(a.onset, '—') + '), ' + lower(a.location, '') + ', ' + lower(a.character, '') +
    ', ένταση ' + (a.intensity || '—') + '/10, ' + lower(a.course, '') + '.';
  brief += ' Χειροτερεύει: ' + listText(a.triggers).toLowerCase() + '. Συνοδά: ' + listText(a.other).toLowerCase() + '.';
  brief += ' Σημάδια κινδύνου: ' + listText(a.redflags).toLowerCase() + '.';
  brief += ' ' + (a.before || '') + '. Φάρμακο: ' + lower(a.medication, '—') + '.' + pregnancy;
  brief += ' Αλλεργίες: ' + listText(allergies) + '. Αγωγή: ' + listText(medications) + '.';

  
  const summary = { complaint: complaint };
  for (const key in a) {
    summary[key] = a[key];
  }
  summary.urgent = urgent;
  summary.brief = brief;

  return {
    specialty: findSpecialty(complaint + ' ' + (a.location || '')),
    summary: summary,
  };
}

module.exports = { questionsFor, makeSummary, findSpecialty, isUrgent };
