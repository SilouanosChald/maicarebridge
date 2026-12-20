


let OLLAMA_URL = 'http://localhost:11434';
if (process.env.OLLAMA_URL) {
  OLLAMA_URL = process.env.OLLAMA_URL;
}

let MODEL = 'gemma3:4b';
if (process.env.OLLAMA_MODEL) {
  MODEL = process.env.OLLAMA_MODEL;
}


let ENABLED = true;
if (process.env.AI === 'off') {
  ENABLED = false;
}


async function status() {
  if (!ENABLED) {
    return { available: false, message: 'AI απενεργοποιημένο' };
  }
  try {
    const res = await fetch(OLLAMA_URL + '/api/tags', { signal: AbortSignal.timeout(3000) });
    const data = await res.json();

    let found = false;
    const models = data.models || [];
    for (const m of models) {
      if (m.name === MODEL || m.name === MODEL + ':latest') {
        found = true;
      }
    }

    if (!found) {
      return { available: false, message: 'λείπει το μοντέλο, τρέξτε: ollama pull ' + MODEL };
    }
    return { available: true, message: 'Ollama · ' + MODEL };
  } catch (err) {
    return { available: false, message: 'το Ollama δεν τρέχει' };
  }
}


async function sendToOllama(prompt) {
  try {
    const res = await fetch(OLLAMA_URL + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(90000), 
    });
    const data = await res.json();
    if (data.message) {
      return data.message.content;
    }
    return null;
  } catch (err) {
    return null;
  }
}


function folderText(patient, records) {
  const allergies = [];
  for (const a of patient.allergies) {
    allergies.push(a.name);
  }
  const medications = [];
  for (const m of patient.medications) {
    if (m.active) {
      medications.push(m.name);
    }
  }

  let text = 'Ασθενής: ' + patient.name + '\n';
  text += 'Αλλεργίες: ' + (allergies.join(', ') || 'καμία') + '\n';
  text += 'Φάρμακα: ' + (medications.join(', ') || 'κανένα') + '\n';
  text += 'Φάκελος:\n';

  
  const lines = [];
  for (const r of records.slice(0, 30)) {
    let details = r.text || '';
    if (r.values) {
      const values = [];
      for (const v of r.values) {
        values.push(v.name + ' ' + v.value + ' ' + v.unit);
      }
      details = values.join(', ');
    }
    if (r.impression) {
      details = 'Συμπέρασμα: ' + r.impression;
    }
    lines.push('- ' + r.date + ' ' + r.title + ': ' + details);
  }
  text += lines.join('\n');
  return text;
}


async function ask(question, patient, records) {
  if (!ENABLED) {
    return null;
  }

  let folder = 'Δεν υπάρχει ανοιχτός φάκελος ασθενή.';
  if (patient) {
    folder = folderText(patient, records);
  }

  let prompt = 'Είσαι βοηθός σε εφαρμογή υγείας. Απάντησε στα ελληνικά, απλά και σύντομα (έως 150 λέξεις).\n';
  prompt += 'Μπορείς να δίνεις γενικές πληροφορίες υγείας (τι είναι μια εξέταση ή μια πάθηση, τι να προσέχει κάποιος).\n';
  prompt += 'Για τον συγκεκριμένο ασθενή χρησιμοποίησε μόνο τα δεδομένα του φακέλου και μην εφευρίσκεις τιμές.\n';
  prompt += 'Μην κάνεις διάγνωση και μην αλλάζεις φάρμακα. Για σοβαρά συμπτώματα πες να μιλήσει αμέσως με γιατρό ή να καλέσει το 112.\n';
  prompt += '\n';
  prompt += folder + '\n';
  prompt += '\n';
  prompt += 'Ερώτηση: ' + question;

  return sendToOllama(prompt);
}



async function explain(record, details) {
  if (!ENABLED) {
    return null;
  }

  let prompt = 'Είσαι βοηθός σε εφαρμογή ιατρικού φακέλου και εξηγείς μια εξέταση στον ίδιο τον ασθενή, στα ελληνικά, απλά (έως 200 λέξεις).\n';
  prompt += 'Πες: τι δείχνει η εξέταση, τι μπορεί γενικά να σημαίνουν οι τιμές που είναι εκτός ορίων, τι να προσέχει, και 2 ερωτήσεις που μπορεί να κάνει στον γιατρό του.\n';
  prompt += 'Κανόνες: μην κάνεις διάγνωση, μην αλλάζεις φάρμακα, μην εφευρίσκεις τιμές. Για σοβαρά συμπτώματα πες του να μιλήσει αμέσως με γιατρό.\n';
  prompt += 'Τελείωσε με: «Γενικές πληροφορίες, όχι διάγνωση. Συζητήστε τα με τον γιατρό σας.»\n';
  prompt += '\n';
  prompt += 'Η εξέταση και γενικές πληροφορίες:\n';
  prompt += details;

  return sendToOllama(prompt);
}

module.exports = { status, ask, explain };
