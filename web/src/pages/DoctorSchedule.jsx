import { useEffect, useState } from 'react';
import { api, minutesToTime } from '../api.js';

const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; 


function toMinutes(time) {
  const parts = time.split(':');
  return Number(parts[0]) * 60 + Number(parts[1]);
}


export default function DoctorSchedule() {
  const [hours, setHours] = useState(null);
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('13:00');
  const [error, setError] = useState('');

  useEffect(function () {
    api.get('/api/doctors/me').then(function (doctor) {
      setHours(doctor.hours);
    });
  }, []);

  
  async function save(updated) {
    try {
      const doctor = await api.put('/api/doctors/me/hours', { hours: updated });
      setHours(doctor.hours);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  
  function add(day) {
    const list = hours[day] || [];
    const updated = { ...hours };
    updated[day] = [...list, [toMinutes(from), toMinutes(to)]];
    save(updated);
  }

  
  function remove(day, index) {
    const list = [];
    for (let i = 0; i < hours[day].length; i++) {
      if (i !== index) {
        list.push(hours[day][i]);
      }
    }
    const updated = { ...hours };
    updated[day] = list;
    save(updated);
  }

  if (!hours) {
    return <p>Φόρτωση...</p>;
  }

  return (
    <div>
      <h1>Ωράριο</h1>
      <div className="card row">
        Νέο διάστημα: <input type="time" style={{ width: 'auto' }} value={from} onChange={function (e) { setFrom(e.target.value); }} />
        – <input type="time" style={{ width: 'auto' }} value={to} onChange={function (e) { setTo(e.target.value); }} />
      </div>
      {error && <div className="error">{error}</div>}
      <div className="card">
        <table>
          <tbody>
            {WEEK.map(function (day) {
              const ranges = hours[day] || [];
              return (
                <tr key={day}>
                  <td><b>{DAYS[day]}</b></td>
                  <td>
                    {ranges.map(function (range, i) {
                      return (
                        <span key={i} className="badge" style={{ marginRight: 6 }}>
                          {minutesToTime(range[0])}–{minutesToTime(range[1])} <a onClick={function () { remove(day, i); }}>✕</a>
                        </span>
                      );
                    })}
                  </td>
                  <td><button className="btn white small" onClick={function () { add(day); }}>+ Προσθήκη</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
