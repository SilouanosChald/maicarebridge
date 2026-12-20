import { useEffect, useState } from 'react';
import { api, minutesToTime } from '../api.js';

const SPECIALTIES = ['Όλες', 'Γενική Ιατρική', 'Καρδιολογία', 'Γαστρεντερολογία', 'Πνευμονολογία', 'Νευρολογία', 'Ορθοπαιδική', 'Δερματολογία'];
const DAYS = ['Κυρ', 'Δευ', 'Τρι', 'Τετ', 'Πεμ', 'Παρ', 'Σαβ'];


function twoDigits(n) {
  if (n < 10) {
    return '0' + n;
  }
  return String(n);
}


function nextDays() {
  const list = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const date = d.getFullYear() + '-' + twoDigits(d.getMonth() + 1) + '-' + twoDigits(d.getDate());

    let label = DAYS[d.getDay()] + ' ' + d.getDate();
    if (i === 0) {
      label = 'Σήμερα';
    }
    if (i === 1) {
      label = 'Αύριο';
    }
    list.push({ date: date, label: label });
  }
  return list;
}



export default function Booking(props) {
  const param = props.param;

  let firstSpecialty = 'Όλες';
  if (param) {
    firstSpecialty = param.specialty;
  }

  const [specialty, setSpecialty] = useState(firstSpecialty);
  const [doctors, setDoctors] = useState([]);
  const [chosen, setChosen] = useState(null); 
  const [day, setDay] = useState(nextDays()[0].date);
  const [slots, setSlots] = useState([]);     
  const [error, setError] = useState('');

  
  useEffect(function () {
    let url = '/api/doctors';
    if (specialty !== 'Όλες') {
      url = '/api/doctors?specialty=' + encodeURIComponent(specialty);
    }
    api.get(url).then(function (list) {
      setDoctors(list);
    });
  }, [specialty]);

  
  useEffect(function () {
    if (chosen) {
      loadSlots();
    }
  }, [chosen, day]);

  function loadSlots() {
    api.get('/api/doctors/' + chosen.id + '/slots?date=' + day).then(function (list) {
      setSlots(list);
    });
  }

  
  async function book(when) {
    let summary = null;
    if (param) {
      summary = param.summary;
    }
    try {
      const appointment = await api.post('/api/appointments', { doctorId: chosen.id, when: when, summary: summary });
      if (appointment.status === 'live') {
        props.go('appointment', appointment.id);
      } else {
        props.go('appointments', appointment.id);
      }
    } catch (err) {
      setError(err.message);
      loadSlots(); 
    }
  }

  function chooseDoctor(doctor) {
    setChosen(doctor);
    setError('');
  }

  function changeSpecialty(e) {
    setSpecialty(e.target.value);
    setChosen(null);
  }

  return (
    <div>
      <h1>Κλείστε ραντεβού</h1>
      {param && <div className="success">Ο γιατρός θα πάρει τη σύνοψη: «{param.summary.complaint}»</div>}

      <div className="card row">
        <label style={{ margin: 0 }}>Ειδικότητα</label>
        <select value={specialty} onChange={changeSpecialty} style={{ width: 'auto' }}>
          {SPECIALTIES.map(function (s) {
            return <option key={s}>{s}</option>;
          })}
        </select>
      </div>
      {error && <div className="error">{error}</div>}

      <h2>1. Διαλέξτε γιατρό</h2>
      <div className="cards">
        {doctors.map(function (d) {
          let className = 'card doctor';
          if (chosen && chosen.id === d.id) {
            className = 'card doctor chosen';
          }
          let office = '';
          if (d.office) {
            office = ' · ' + d.office;
          }
          return (
            <div key={d.id} className={className} onClick={function () { chooseDoctor(d); }}>
              <h2>Dr. {d.name}</h2>
              <p className="gray small">{d.specialty}{office}</p>
              {d.availability.now && <span className="badge">🟢 Διαθέσιμος τώρα</span>}
              {!d.availability.now && <span className="badge gray-badge">Με ραντεβού</span>}
            </div>
          );
        })}
      </div>

      {chosen && (
        <div className="card">
          <h2>2. Διαλέξτε μέρα και ώρα με Dr. {chosen.name}</h2>
          {chosen.availability.now && (
            <p><button className="btn" onClick={function () { book('now'); }}>Συνεδρία τώρα</button> <span className="gray small">ή κλείστε για αργότερα:</span></p>
          )}
          <div className="days">
            {nextDays().map(function (d) {
              let className = '';
              if (day === d.date) {
                className = 'selected';
              }
              return <button key={d.date} className={className} onClick={function () { setDay(d.date); }}>{d.label}</button>;
            })}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            {slots.length === 0 && <p className="gray">Δεν υπάρχουν ελεύθερες ώρες αυτή τη μέρα. Δοκιμάστε άλλη μέρα.</p>}
            {slots.map(function (s) {
              return <button key={s.iso} className="btn white small" onClick={function () { book(s.iso); }}>{minutesToTime(s.minutes)}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}
