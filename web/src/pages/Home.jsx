import { useEffect, useState } from 'react';
import { api, formatDate, formatTime } from '../api.js';


export default function Home(props) {
  const user = props.user;
  const go = props.go;
  const [records, setRecords] = useState([]);
  const [appointments, setAppointments] = useState([]);

  useEffect(function () {
    api.get('/api/patients/' + user.patientId + '/records').then(function (list) {
      setRecords(list);
    });
    api.get('/api/appointments').then(function (list) {
      setAppointments(list);
    });
  }, []);

  
  let next = null;
  for (const a of appointments) {
    if (a.status === 'live' || a.status === 'booked') {
      next = a;
      break;
    }
  }

  
  const recent = [];
  for (const r of records) {
    if (r.type === 'lab' || r.type === 'imaging') {
      recent.push(r);
    }
  }

  let nextButton = 'Λεπτομέρειες';
  if (next && next.status === 'live') {
    nextButton = 'Μπείτε τώρα';
  }

  return (
    <div>
      <h1>Γεια σας, {user.name}</h1>
      <p className="gray">Τι θέλετε να κάνετε σήμερα; Για ερωτήσεις, γράψτε στον βοηθό αριστερά.</p>
      <div className="cards">
        <div className="card warning">
          <h2>Δεν νιώθετε καλά;</h2>
          <p>Απαντήστε σε λίγες ερωτήσεις και ο γιατρός θα πάρει σύνοψη.</p>
          <button className="btn orange" onClick={function () { go('symptoms'); }}>Έλεγχος συμπτωμάτων</button>
        </div>
        <div className="card">
          <h2>Επόμενο ραντεβού</h2>
          {next && (
            <>
              <p>Dr. {next.doctorName} · {formatTime(next.startsAt)}</p>
              <button className="btn" onClick={function () { go('appointment', next.id); }}>{nextButton}</button>
            </>
          )}
          {!next && (
            <>
              <p className="gray">Δεν έχετε ραντεβού.</p>
              <button className="btn white" onClick={function () { go('booking'); }}>Κλείστε ραντεβού</button>
            </>
          )}
        </div>
      </div>
      <div className="card">
        <h2>Πρόσφατα αποτελέσματα</h2>
        {recent.slice(0, 5).map(function (r) {
          return (
            <div key={r.id} className="list-item" onClick={function () { go('record', r.id); }}>
              <span>{r.title}</span>
              <span className="gray small">{formatDate(r.date)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
