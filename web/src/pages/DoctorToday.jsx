import { useEffect, useState } from 'react';
import { api, formatTime } from '../api.js';


export default function DoctorToday(props) {
  const user = props.user;
  const go = props.go;
  const [appointments, setAppointments] = useState([]);
  const [online, setOnline] = useState(false); 

  
  function load() {
    api.get('/api/appointments').then(function (list) {
      const active = [];
      for (const a of list) {
        if (a.status === 'live' || a.status === 'booked') {
          active.push(a);
        }
      }
      setAppointments(active);
    });
  }

  
  useEffect(function () {
    load();
    api.get('/api/doctors/me').then(function (doctor) {
      setOnline(doctor.online);
    });
    const timer = setInterval(load, 10000);
    return function () {
      clearInterval(timer);
    };
  }, []);

  async function toggleOnline() {
    await api.patch('/api/doctors/me', { online: !online });
    setOnline(!online);
  }

  return (
    <div>
      <h1>Γεια σας, {user.name}</h1>
      <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={online} onChange={toggleOnline} /> Δέχομαι άμεσες συνεδρίες</label>
      <br />
      <div className="card">
        <h2>Ραντεβού</h2>
        {appointments.length === 0 && <p className="gray">Δεν υπάρχουν ραντεβού.</p>}
        {appointments.map(function (a) {
          return (
            <div key={a.id} className="list-item" style={{ cursor: 'default' }}>
              <div>
                <b>{a.patientName}</b> {a.status === 'live' && <span className="badge">Περιμένει τώρα</span>}
                {a.summary && a.summary.urgent && <span className="badge red">Επείγον</span>}
                <div className="small gray">{formatTime(a.startsAt)} · {a.reason}</div>
              </div>
              <div className="row">
                <button className="btn white small" onClick={function () { go('appointment', a.id); }}>Άνοιγμα</button>
                <button className="btn white small" onClick={function () { go('patient', a.patientId); }}>Φάκελος</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
