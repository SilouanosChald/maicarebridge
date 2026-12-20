import { useEffect, useState } from 'react';
import { api, formatTime, STATUS_NAMES } from '../api.js';



export default function Admin(props) {
  const [data, setData] = useState(null);

  useEffect(function () {
    api.get('/api/admin').then(function (result) {
      setData(result);
    });
  }, []);

  if (!data) {
    return <p>Φόρτωση...</p>;
  }

  let title = 'Γιατροί & ραντεβού';
  if (props.user.role === 'admin') {
    title = 'Ιστορικό πρόσβασης';
  }

  return (
    <div>
      <h1>{title}</h1>

      {}
      {data.audit && (
        <div className="card table-wrap">
          <h2>Ιστορικό πρόσβασης (τελευταίες 200 ενέργειες)</h2>
          <table>
            <thead><tr><th>Πότε</th><th>Χρήστης</th><th>Ενέργεια</th></tr></thead>
            <tbody>
              {data.audit.map(function (a) {
                return <tr key={a.id}><td>{formatTime(a.at)}</td><td>{a.user_name}</td><td>{a.action}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="cards">
        <div className="card table-wrap">
          <h2>Γιατροί</h2>
          <table>
            <tbody>
              {data.doctors.map(function (d) {
                let online = <span className="badge gray-badge">offline</span>;
                if (d.online) {
                  online = <span className="badge green">online</span>;
                }
                return <tr key={d.id}><td>Dr. {d.name}</td><td>{d.specialty}</td><td>{online}</td></tr>;
              })}
            </tbody>
          </table>
        </div>

        <div className="card table-wrap">
          <h2>Ραντεβού</h2>
          <table>
            <tbody>
              {data.appointments.map(function (a) {
                return (
                  <tr key={a.id}>
                    <td>{formatTime(a.startsAt)}</td>
                    <td>Dr. {a.doctorName}</td>
                    <td><span className="badge">{STATUS_NAMES[a.status]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
