import { useEffect, useState } from 'react';
import { api, formatTime } from '../api.js';


const STATUS = { booked: 'Κλεισμένο', live: 'Τώρα', done: 'Ολοκληρώθηκε', cancelled: 'Ακυρώθηκε' };


export default function Appointments(props) {
  const go = props.go;
  const [list, setList] = useState([]);

  useEffect(function () {
    api.get('/api/appointments').then(function (appointments) {
      setList(appointments);
    });
  }, []);

  return (
    <div>
      <h1>Ραντεβού</h1>
      <button className="btn" onClick={function () { go('booking'); }}>+ Νέο ραντεβού</button>
      <br /><br />
      <div className="card">
        {list.length === 0 && <p className="gray">Δεν έχετε ραντεβού.</p>}
        {list.map(function (a) {
          return (
            <div key={a.id} className="list-item" onClick={function () { go('appointment', a.id); }}>
              <span>Dr. {a.doctorName} · {formatTime(a.startsAt)}</span>
              <span className="row">
                <span className="badge">{STATUS[a.status]}</span>
                <button
                  className="btn white small"
                  onClick={function (e) {
                    e.stopPropagation(); 
                    go('messages', a.doctorId);
                  }}
                >
                  ✉️ Μήνυμα
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
