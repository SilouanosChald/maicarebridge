import { useEffect, useState } from 'react';
import { api, formatDate } from '../api.js';


function countOut(record) {
  let count = 0;
  const values = record.values || [];
  for (const v of values) {
    if (v.high !== null && v.high !== undefined && (v.value > v.high || v.value < (v.low || 0))) {
      count++;
    }
  }
  return count;
}


export default function Records(props) {
  const type = props.type;
  const [records, setRecords] = useState([]);

  useEffect(function () {
    api.get('/api/patients/' + props.user.patientId + '/records').then(function (list) {
      const mine = [];
      for (const r of list) {
        if (r.type === type) {
          mine.push(r);
        }
      }
      setRecords(mine);
    });
  }, [type]);

  let title = 'Απεικονίσεις';
  if (type === 'lab') {
    title = 'Εξετάσεις';
  }

  return (
    <div>
      <h1>{title}</h1>
      <div className="card">
        {records.length === 0 && <p className="gray">Δεν υπάρχουν ακόμα.</p>}
        {records.map(function (r) {
          const out = countOut(r);
          return (
            <div key={r.id} className="list-item" onClick={function () { props.go('record', r.id); }}>
              <span>{r.title} {out > 0 && <span className="badge red">{out} εκτός ορίων</span>}</span>
              <span className="gray small">{formatDate(r.date)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
