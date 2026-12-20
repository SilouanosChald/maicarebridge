import { useEffect, useState } from 'react';
import { api, formatTime, downloadCsv, dayFromToday, ROLE_NAMES, STATUS_NAMES } from '../api.js';

const RECORD_NAMES = { lab: 'Εξετάσεις', imaging: 'Απεικονίσεις', diagnosis: 'Διαγνώσεις', report: 'Γνωματεύσεις', visit: 'Επισκέψεις' };


function Stat(props) {
  return (
    <div className="stat">
      <div className="stat-number">{props.value}</div>
      <div className="small gray">{props.label}</div>
    </div>
  );
}


function CountTable(props) {
  const keys = Object.keys(props.counts);
  if (props.sort) {
    keys.sort();
  }
  return (
    <table>
      <tbody>
        {keys.map(function (key) {
          let label = key;
          if (props.names && props.names[key]) {
            label = props.names[key];
          }
          return <tr key={key}><td>{label}</td><td className="num">{props.counts[key]}</td></tr>;
        })}
      </tbody>
    </table>
  );
}


export default function SystemReport() {
  const [report, setReport] = useState(null);
  const [from, setFrom] = useState(dayFromToday(-30));
  const [to, setTo] = useState(dayFromToday(0));

  useEffect(function () {
    api.get('/api/reports/system').then(function (data) {
      setReport(data);
    });
  }, []);

  
  async function exportAudit() {
    const data = await api.get('/api/reports/audit?from=' + from + '&to=' + to);
    const rows = [['Ημερομηνία', 'Χρήστης', 'Ενέργεια', 'Ασθενής (id)']];
    for (const r of data.rows) {
      rows.push([formatTime(r.at), r.user_name, r.action, r.patient_id || '']);
    }
    downloadCsv('istoriko-' + from + '-' + to + '.csv', rows);
  }

  if (!report) {
    return <p>Φόρτωση...</p>;
  }

  let totalUsers = 0;
  for (const role in report.users) {
    totalUsers += report.users[role];
  }

  return (
    <div>
      <h1>Αναφορά συστήματος</h1>
      <p className="gray">Χρήστες, συνδέσεις, ραντεβού και δεδομένα όλης της πλατφόρμας.</p>

      <div className="stats">
        <Stat value={totalUsers} label="χρήστες" />
        <Stat value={report.loggedIn7} label="συνδέθηκαν τις τελευταίες 7 μέρες" />
        <Stat value={report.loggedIn30} label="συνδέθηκαν τις τελευταίες 30 μέρες" />
        <Stat value={report.neverLoggedIn} label="δεν έχουν συνδεθεί ποτέ" />
        <Stat value={report.inactive} label="ανενεργοί λογαριασμοί" />
      </div>

      <div className="cards">
        <div className="card">
          <h2>Χρήστες ανά ρόλο</h2>
          <CountTable counts={report.users} names={ROLE_NAMES} />
        </div>
        <div className="card">
          <h2>Ραντεβού ανά κατάσταση</h2>
          <CountTable counts={report.appointments} names={STATUS_NAMES} />
        </div>
        <div className="card">
          <h2>Έγγραφα φακέλων</h2>
          <CountTable counts={report.records} names={RECORD_NAMES} />
          <h2 style={{ marginTop: 16 }}>Από πού ήρθαν</h2>
          <CountTable counts={report.sources} />
        </div>
      </div>

      <div className="cards">
        <div className="card">
          <h2>Ραντεβού ανά μήνα</h2>
          <CountTable counts={report.appointmentsByMonth} sort={true} />
        </div>
        <div className="card">
          <h2>Ιστορικό πρόσβασης (30 μέρες): {report.auditTotal} ενέργειες</h2>
          <table>
            <tbody>
              {report.auditUsers.map(function (u) {
                return <tr key={u.name}><td>{u.name}</td><td className="num">{u.n}</td></tr>;
              })}
            </tbody>
          </table>
          <h2 style={{ marginTop: 16 }}>Εξαγωγή ιστορικού σε CSV</h2>
          <div className="row">
            <input type="date" value={from} onChange={function (e) { setFrom(e.target.value); }} style={{ width: 'auto' }} />
            <span>έως</span>
            <input type="date" value={to} onChange={function (e) { setTo(e.target.value); }} style={{ width: 'auto' }} />
            <button className="btn white" onClick={exportAudit}>⬇ CSV</button>
          </div>
        </div>
      </div>
    </div>
  );
}
