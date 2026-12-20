import { useEffect, useState } from 'react';
import { api, formatDate, downloadFile } from '../api.js';


export default function DoctorPatient(props) {
  const go = props.go;
  const patientId = props.param;
  const [patient, setPatient] = useState(null);
  const [records, setRecords] = useState([]);

  useEffect(function () {
    api.get('/api/patients/' + patientId).then(function (p) {
      setPatient(p);
    });
    props.setContext({ patientId: patientId }); 
    api.get('/api/patients/' + patientId + '/records').then(function (list) {
      setRecords(list);
    });
  }, [patientId]);

  
  async function exportFhir() {
    const bundle = await api.get('/api/fhir/patients/' + patientId);
    downloadFile('fhir-' + patientId + '.json', JSON.stringify(bundle, null, 2), 'application/fhir+json');
  }

  if (!patient) {
    return <p>Φόρτωση...</p>;
  }

  
  const medications = [];
  for (const m of patient.medications) {
    if (m.active) {
      medications.push(m.name);
    }
  }

  return (
    <div>
      <a onClick={function () { go('patients'); }}>← Ασθενείς</a>
      <h1>{patient.name}</h1>
      <div className="row">
        <button className="btn" onClick={function () { go('messages', patientId); }}>✉️ Μήνυμα</button>
        <button className="btn white" onClick={exportFhir}>⬇ FHIR</button>
      </div>
      <br /><br />
      <div className="cards">
        <div className="card">
          <h2>Στοιχεία</h2>
          <p>{patient.sex} · γεν. {formatDate(patient.birthDate)} · ομάδα αίματος {patient.bloodType || '—'}</p>
          <p className="small">📞 {patient.phone || '—'} · ✉️ {patient.email || '—'}</p>
          <p className="small">Έκτακτη ανάγκη: {patient.emergencyContact || '—'}</p>
          <p>Αλλεργίες: {patient.allergies.map(function (a) {
            return <span key={a.name} className="badge red">{a.name}</span>;
          })}</p>
          <p>Φάρμακα: {medications.join(', ') || '—'}</p>
        </div>
        <div className="card">
          <h2>Φάκελος</h2>
          {records.map(function (r) {
            return (
              <div key={r.id} className="list-item" onClick={function () { go('record', r.id); }}>
                <span>{r.title} {r.code && <span className="small gray">({r.code})</span>}</span>
                <span className="gray small">{formatDate(r.date)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
