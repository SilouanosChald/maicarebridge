import { useEffect, useState } from 'react';
import { api, formatDate, downloadFile } from '../api.js';


export default function Health(props) {
  const user = props.user;
  const go = props.go;
  const [patient, setPatient] = useState(null);
  const [records, setRecords] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.get('/api/patients/' + user.patientId).then(function (p) {
      setPatient(p);
    });
    api.get('/api/patients/' + user.patientId + '/records').then(function (list) {
      setRecords(list);
    });
  }

  useEffect(function () {
    load();
  }, []);

  
  async function exportFhir() {
    const bundle = await api.get('/api/fhir/patients/' + user.patientId);
    downloadFile('fakelos-fhir.json', JSON.stringify(bundle, null, 2), 'application/fhir+json');
  }

  
  async function importFhir(e) {
    const file = e.target.files[0];
    e.target.value = ''; 
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      let bundle;
      try {
        bundle = JSON.parse(text);
      } catch (err) {
        throw new Error('Το αρχείο δεν είναι JSON');
      }
      const r = await api.post('/api/fhir/import', bundle);
      setMessage('Μπήκαν στον φάκελο: ' + r.diagnoses + ' διαγνώσεις, ' + r.labs + ' εξετάσεις, ' + r.imaging + ' απεικονίσεις, ' +
        r.documents + ' έγγραφα, ' + r.allergies + ' αλλεργίες, ' + r.medications + ' φάρμακα.' +
        (r.skipped > 0 ? ' (' + r.skipped + ' υπήρχαν ήδη)' : ''));
      setError('');
      load();
    } catch (err) {
      setError(err.message);
      setMessage('');
    }
  }

  if (!patient) {
    return <p>Φόρτωση...</p>;
  }

  
  const diagnoses = [];
  const others = [];
  for (const r of records) {
    if (r.type === 'diagnosis') {
      diagnoses.push(r);
    }
    if (r.type === 'report' || r.type === 'visit') {
      others.push(r);
    }
  }

  return (
    <div>
      <h1>Διαγνώσεις & φάρμακα</h1>
      {message && <div className="success">{message}</div>}
      {error && <div className="error">{error}</div>}
      <div className="cards">
        <div className="card">
          <h2>Διαγνώσεις</h2>
          {diagnoses.length === 0 && <p className="gray">Καμία</p>}
          {diagnoses.map(function (r) {
            return (
              <div key={r.id} className="list-item" onClick={function () { go('record', r.id); }}>
                <span>
                  {r.title}
                  {r.code && <div className="small gray">{r.codeSystem} {r.code}</div>}
                </span>
                <span className="badge">{r.status}</span>
              </div>
            );
          })}
        </div>

        <div className="card">
          <h2>Φάρμακα</h2>
          {patient.medications.map(function (m) {
            let state = 'Σταμάτησε';
            if (m.active) {
              state = 'Ενεργό';
            }
            return (
              <div key={m.name} className="list-item">
                <span>{m.name} <span className="gray small">{m.dose}</span></span>
                <span className="badge">{state}</span>
              </div>
            );
          })}
          <h2 style={{ marginTop: 16 }}>Αλλεργίες</h2>
          {patient.allergies.length === 0 && <p className="gray">Καμία</p>}
          {patient.allergies.map(function (a) {
            return <div key={a.name}><span className="badge red">{a.name}</span> <span className="small gray">{a.reaction}</span></div>;
          })}
        </div>

        <div className="card">
          <h2>Γνωματεύσεις & επισκέψεις</h2>
          {others.length === 0 && <p className="gray">Δεν υπάρχουν ακόμα.</p>}
          {others.map(function (r) {
            return (
              <div key={r.id} className="list-item" onClick={function () { go('record', r.id); }}>
                <span>{r.title}</span><span className="gray small">{formatDate(r.date)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h2>Ο φάκελός μου σε άλλα συστήματα (HL7 FHIR)</h2>
        <p className="gray small">
          Κατεβάστε τον φάκελο σε μορφή FHIR (International Patient Summary) για να τον δώσετε σε γιατρό ή άλλο σύστημα,
          ή φέρτε εδώ ένα αρχείο FHIR από άλλο σύστημα (π.χ. τον εθνικό ηλεκτρονικό φάκελο υγείας).
        </p>
        <div className="row">
          <button className="btn" onClick={exportFhir}>⬇ Λήψη φακέλου (FHIR)</button>
          <label className="btn white file-button">
            ⬆ Εισαγωγή αρχείου FHIR
            <input type="file" accept=".json,application/json,application/fhir+json" onChange={importFhir} />
          </label>
        </div>
      </div>
    </div>
  );
}
